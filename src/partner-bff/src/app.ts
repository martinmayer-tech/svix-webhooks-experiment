import { readFileSync } from 'node:fs';
import type { Socket } from 'node:net';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { BffError, errorBody, eventNotFound, UpstreamError } from './errors.js';
import { servesHost } from './host-names.js';
import { parseListQuery } from './list-query.js';
import { createReceiverClient, type FetchLike } from './receiver-client.js';
import type { BffSettings } from './settings.js';
import { callerAddress, createLimiter, DEFAULT_FAILURE_LIMIT, DEFAULT_REQUEST_LIMIT, RATE_LIMITED } from './rate-limit.js';
import { isSignInToken, sentToken } from './sign-in.js';
import { addStopRule } from './stop-rule.js';
import { serverOptions, type TlsSettings } from './tls.js';
import { toWebhookView } from './webhook-view.js';

export type { FetchLike } from './receiver-client.js';

export interface AppOptions {
  settings: BffSettings;
  fetch?: FetchLike;
  /** A Fastify logger option. Tests pass one to inspect what is logged. */
  logger?: false | { level: string; stream: NodeJS.WritableStream };
  /** The rate limits (ADR-0045). Each default applies when absent. Tests set the clock. */
  limits?: { requests?: number; failures?: number; now?: () => number };
  /** The certificate pair (ADR-0047). Absent, the app serves HTTP. */
  tls?: TlsSettings | undefined;
}

const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
// Above the 128-character id limit, as in the receiver, so a longer path id reaches the pattern check, not 414.
const MAX_PARAM_LENGTH = 1024;
const REDACTED_PATHS = ['req.headers.authorization'];
const PREFLIGHT_MAX_AGE_S = 600;
const ROUTER_ERROR_PATH = '(router error)';
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

/** True when the router refuses the path: a broken percent code, or a part over the parameter limit. */
function isRouterErrorPath(path: string): boolean {
  if (path.split('/').some((part) => part.length > MAX_PARAM_LENGTH)) return true;
  try {
    decodeURIComponent(path);
    return false;
  } catch {
    return true;
  }
}

/** The Fastify request entry, except that a path the router refuses is never logged (REQ-1204). */
function requestLogEntry(request: FastifyRequest) {
  const path = request.url.split('?', 1)[0] ?? '';
  const version = request.headers['accept-version'];
  return {
    method: request.method,
    url: isRouterErrorPath(path) ? ROUTER_ERROR_PATH : request.url,
    version: Array.isArray(version) ? version[0] : version,
    host: request.host,
    remoteAddress: request.ip,
    remotePort: request.socket?.remotePort,
  };
}

/** Every logger redacts the inbound authorization header and never logs a refused path. */
function loggerOption(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (logger === false) return false;
  const base = { redact: REDACTED_PATHS, serializers: { req: requestLogEntry } };
  if (logger === undefined) return { level: 'info', ...base };
  return { level: logger.level, stream: logger.stream, ...base };
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  return typeof error.statusCode === 'number' ? error.statusCode : undefined;
}

function sendRouteNotFound(reply: FastifyReply): FastifyReply {
  return reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.'));
}

/** Maps each failure to the error envelope. Logs name the operation and a fixed reason only. */
function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof UpstreamError) {
      request.log.error({ operation: error.operation, reason: error.reason }, 'receiver call failed');
    }
    if (error instanceof BffError) {
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }
    const status = statusOf(error);
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    }
    request.log.error({ errorName: error instanceof Error ? error.name : 'unknown' }, 'request failed');
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) => sendRouteNotFound(reply));
}

/** CORS is one named origin, set by hand. Unset, no reply carries the header. */
function setCorsHeaders(request: FastifyRequest, reply: FastifyReply, allowedOrigin: string | undefined): void {
  if (allowedOrigin === undefined) return;
  reply.header('vary', 'Origin');
  if (request.headers.origin === allowedOrigin) {
    reply.header('access-control-allow-origin', allowedOrigin);
  }
}

function registerCors(app: FastifyInstance, allowedOrigin: string | undefined): void {
  if (allowedOrigin === undefined) return;
  app.addHook('onSend', async (request, reply, payload) => {
    setCorsHeaders(request, reply, allowedOrigin);
    return payload;
  });
}

/**
 * Answers a router error in the error envelope (ADR-0032). Fastify sends a broken percent code and
 * an over-long path part to `frameworkErrors` before any route or hook runs, so the handler sets
 * nosniff and the CORS headers itself. No body or log line holds the raw path.
 */
function routerErrorHandler(allowedOrigin: string | undefined) {
  return (error: FastifyError, request: FastifyRequest, reply: FastifyReply): void => {
    const send = (status: number, code: string, message: string) => {
      setCorsHeaders(request, reply, allowedOrigin);
      void reply.code(status).header('x-content-type-options', 'nosniff').send(errorBody(code, message));
    };
    if (error.statusCode === 400) return send(400, 'VALIDATION_ERROR', 'The request cannot be read.');
    if (error.statusCode === 414) return send(404, 'NOT_FOUND', 'The route does not exist.');
    request.log.error({ errorCode: error.code }, 'router error');
    return send(500, 'INTERNAL_ERROR', 'An internal error occurred.');
  };
}

const RAW_ERROR_BODY = JSON.stringify(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
const RAW_ERROR_REPLY = [
  'HTTP/1.1 400 Bad Request',
  'Content-Type: application/json; charset=utf-8',
  'X-Content-Type-Options: nosniff',
  'Connection: close',
  `Content-Length: ${Buffer.byteLength(RAW_ERROR_BODY)}`,
  '',
  RAW_ERROR_BODY,
].join('\r\n');

/**
 * Answers raw HTTP that Node's parser refuses before Fastify routes it (ADR-0039). Every code,
 * an oversized header included, gets one 400 in the error envelope. The reply and the log never
 * hold the request bytes, and no CORS header goes out since Node parsed no Origin. A reset or a
 * socket that cannot take a write gets no reply. The handler destroys the socket and never throws.
 */
function clientErrorHandler(error: Error & { code?: string }, socket: Socket): void {
  try {
    if (error.code !== 'ECONNRESET' && socket.writable && !socket.destroyed) {
      socket.write(RAW_ERROR_REPLY);
    }
  } catch {
    // The socket failed mid-write. Destroying it below is all that is left to do.
  }
  try {
    socket.destroy();
  } catch {
    // A socket that cannot be destroyed is already gone.
  }
}

/**
 * Node answers an HTTP/1.1 request with no Host header with an empty 400 of its own, so the server
 * turns that check off and this hook answers it in the error envelope instead (ADR-0039). Two Host
 * headers get the same 400, since a proxy in front could act on the other one (ADR-0046).
 */
function registerHostCheck(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    const { httpVersionMajor, httpVersionMinor } = request.raw;
    const needsHost = httpVersionMajor > 1 || (httpVersionMajor === 1 && httpVersionMinor >= 1);
    const hosts = request.raw.headersDistinct?.host?.length ?? (request.headers.host === undefined ? 0 : 1);
    if (hosts === 1 || (hosts === 0 && !needsHost)) return;
    return reply
      .code(400)
      .header('connection', 'close')
      .send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
  });
}

/**
 * Refuses a host name outside the allowlist, so a web page that points its own name at this address
 * reads nothing. /health skips it, since a health check often calls by address (ADR-0046).
 */
function registerHostAllowlist(app: FastifyInstance, allowedHosts: ReadonlySet<string>): void {
  app.addHook('onRequest', async (request, reply) => {
    const { host } = request.headers;
    if (request.routeOptions.url === '/health' || host === undefined || servesHost(allowedHosts, host)) return;
    return reply.code(421).send(errorBody('MISDIRECTED_REQUEST', 'This service does not serve the requested host.'));
  });
}

/** Lets the allowed origin send the sign-in token to a /v1 route. Any other preflight gets the usual 404. */
function registerPreflight(app: FastifyInstance, allowedOrigin: string | undefined): void {
  if (allowedOrigin === undefined) return;
  app.addHook('onRequest', async (request, reply) => {
    const isPreflight = request.method === 'OPTIONS' && request.headers['access-control-request-method'] !== undefined;
    if (!isPreflight || request.headers.origin !== allowedOrigin || !request.url.startsWith('/v1/')) return;
    return reply
      .code(204)
      .header('access-control-allow-methods', 'GET')
      .header('access-control-allow-headers', 'Authorization')
      .header('access-control-max-age', PREFLIGHT_MAX_AGE_S)
      .send();
  });
}

/** Sends the 429. A page script on the allowed origin can read the wait. */
function sendRateLimited(
  request: FastifyRequest,
  reply: FastifyReply,
  allowedOrigin: string | undefined,
  wait: number,
): FastifyReply {
  if (allowedOrigin !== undefined && request.headers.origin === allowedOrigin) {
    reply.header('access-control-expose-headers', 'Retry-After');
  }
  return reply.code(429).header('retry-after', wait).send(errorBody(RATE_LIMITED.code, RATE_LIMITED.message));
}

/**
 * The hook for each route that serves partner data. An address with too many wrong tokens gets 429
 * before the check, so a right guess looks the same as a wrong one (ADR-0045, ADR-0046).
 */
function signInCheck(
  { signInToken, allowedOrigin }: BffSettings,
  { failures = DEFAULT_FAILURE_LIMIT, now }: NonNullable<AppOptions['limits']>,
) {
  const failuresByAddress = createLimiter(failures, now);
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const address = callerAddress(request.ip);
    const wait = failuresByAddress.blocked(address);
    if (wait > 0) return sendRateLimited(request, reply, allowedOrigin, wait);
    const token = sentToken(request.headers.authorization);
    if (token !== undefined && isSignInToken(token, signInToken)) return;
    // A request with no token guesses nothing, and any web page can send one, so it never counts (ADR-0045).
    if (token !== undefined) failuresByAddress.take(address);
    return reply
      .code(401)
      .header('www-authenticate', 'Bearer')
      .send(errorBody('UNAUTHORIZED', 'The sign-in token is missing or wrong.'));
  };
}

/** Refuses an address over its request limit. /health skips it, so a health check never fails under load (ADR-0045). */
function registerRequestLimit(
  app: FastifyInstance,
  allowedOrigin: string | undefined,
  { requests = DEFAULT_REQUEST_LIMIT, now }: NonNullable<AppOptions['limits']>,
): void {
  const requestsByAddress = createLimiter(requests, now);
  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.url === '/health') return;
    const wait = requestsByAddress.take(callerAddress(request.ip));
    if (wait > 0) return sendRateLimited(request, reply, allowedOrigin, wait);
  });
}

/**
 * Answers an unknown route before the body parser runs, so a broken or large body still gets 404
 * (ADR-0043). The onSend hooks add nosniff and the CORS headers, as on any other reply.
 */
function registerEarlyNotFound(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (request.is404) return sendRouteNotFound(reply);
  });
}

/**
 * Loads tracingPlugin, then declares the routes in a plugin that shares the root scope. Fastify
 * builds a route's request logger from the factory in force when the route is declared, so the
 * routes come after the plugin and the `incoming request` line carries the trace ids.
 */
function withTracing(app: FastifyInstance, declareRoutes: (app: FastifyInstance) => void): void {
  void app.register(tracingPlugin);
  void app.register(
    Object.assign(async (scope: FastifyInstance) => declareRoutes(scope), { [Symbol.for('skip-override')]: true }),
  );
}

/** Builds the BFF HTTP server. Every route is a GET and makes at most one receiver call. */
export function buildApp(options: AppOptions): FastifyInstance {
  const { settings } = options;
  const receiver = createReceiverClient(
    settings.receiverUrl,
    settings.receiverReadToken,
    options.fetch ?? ((input, init) => fetch(input, init)),
  );

  const app = Fastify({
    logger: loggerOption(options.logger),
    routerOptions: { maxParamLength: MAX_PARAM_LENGTH },
    frameworkErrors: routerErrorHandler(settings.allowedOrigin),
    clientErrorHandler,
    ...serverOptions(options.tls),
    // A request on an open socket during a stop gets its answer. No contract lists 503 (ADR-0041).
    return503OnClosing: false,
  });
  addStopRule(app);

  // Every reply carries nosniff. Fastify skips onSend for router errors, so their handler sets it too (ADR-0032).
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    return payload;
  });
  registerErrorHandlers(app);
  registerCors(app, settings.allowedOrigin);
  registerHostCheck(app);
  registerHostAllowlist(app, settings.allowedHosts);
  // The preflight comes before the limit. A browser hides the 429 of a refused preflight from the page.
  registerPreflight(app, settings.allowedOrigin);
  registerRequestLimit(app, settings.allowedOrigin, options.limits ?? {});
  registerEarlyNotFound(app);
  const signedInOnly = { onRequest: signInCheck(settings, options.limits ?? {}) };

  withTracing(app, (app) => {
    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

    app.get('/v1/webhooks', signedInOnly, async (request) => {
      const query = parseListQuery(request.query);
      const list = await receiver.listEvents('listWebhooks', query, true);
      return {
        data: list.data.map((event) => toWebhookView('listWebhooks', event)),
        nextCursor: list.nextCursor,
      };
    });

    app.get<{ Params: { id: string } }>('/v1/webhooks/:id', signedInOnly, async (request) => {
      const { id } = request.params;
      // An id outside the pattern cannot be stored, so the receiver is not asked.
      if (!EVENT_ID_PATTERN.test(id)) throw eventNotFound();
      const event = await receiver.readEvent('getWebhook', id);
      if (event === undefined) throw eventNotFound();
      return toWebhookView('getWebhook', event);
    });

    app.get('/v1/summary', signedInOnly, async () => {
      const list = await receiver.listEvents('getSummary', new URLSearchParams({ limit: '1' }), false);
      return {
        total: list.stats.total,
        byEventType: list.stats.byEventType,
        lastReceivedAt: list.data[0]?.receivedAt ?? null,
      };
    });
  });

  return app;
}
