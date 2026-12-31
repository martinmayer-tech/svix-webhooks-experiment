import { readFileSync } from 'node:fs';
import type { IncomingHttpHeaders } from 'node:http';
import type { Duplex, Writable } from 'node:stream';
import { EVENT_TYPES, validateEvent } from '@svix-webhooks-experiment/api-events';
import { recordDeliveryAttributes, tracingPlugin } from '@svix-webhooks-experiment/tracing';
import Fastify, { type FastifyError, type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { Webhook } from 'svix';
import { deliveryAuthOk, readTokenOk, sendsBearerToken, singleHeader } from './auth.js';
import { callerAddress, createLimiter, DEFAULT_FAILURE_LIMIT, RATE_LIMITED } from './rate-limit.js';
import type { ReceiverSettings } from './settings.js';
import { addStopRule } from './stop-rule.js';
import { serverOptions, type TlsSettings } from './tls.js';
import { decodeCursor, encodeCursor, EventStore, type PageQuery, type StoredEvent } from './store.js';

export interface AppOptions {
  settings: ReceiverSettings;
  /** Log lines go here as JSON. Absent means no log output. */
  logger?: Writable;
  /** The receiver clock for receivedAt. */
  now?: () => Date;
  /** The rate limits (ADR-0045). Each default applies when absent. A trusted proxy names the caller (ADR-0060). Tests set the clock. */
  limits?: { failures?: number; trustedProxies?: string[] | undefined; now?: () => number };
  /** The certificate pair (ADR-0047). Absent, the app serves HTTP. */
  tls?: TlsSettings | undefined;
}

interface FieldError {
  field: string;
  message: string;
}

interface EventParams {
  id: string;
}

/** The three Svix headers that `Webhook.verify` checks. */
type SvixHeaders = {
  'svix-id': string;
  'svix-timestamp': string;
  'svix-signature': string;
};

/** A payload that passed `validateEvent`. */
interface CheckedPayload {
  id: string;
  type: string;
  occurredAt: string;
  data: Record<string, unknown>;
}

type Query = Record<string, unknown>;

const BODY_LIMIT_BYTES = 256 * 1024;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const CURSOR_MAX_LENGTH = 200;
/** The EventId pattern for a svix-id and a read path id. ADR-0031 records the check. */
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/** The contract pattern for svix-timestamp. The SDK reads the header with parseInt. ADR-0037 records the check. */
const TIMESTAMP_PATTERN = /^[0-9]{1,12}$/;
// Above the 128-character id limit, so a longer path id reaches the pattern check and gets 404, not 414.
const MAX_PARAM_LENGTH = 1024;
const REFUSED_MESSAGE = 'The request was refused.';
/** The log stand-in for a path the router refuses. */
const ROUTER_ERROR_PATH = '(router error)';
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

/** A failure with a fixed code and status. Its message is safe to send. */
class ReceiverError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: FieldError[] | undefined;

  constructor(statusCode: number, code: string, message: string, details?: FieldError[]) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

// One fixed 401 for every auth or signature failure, so a reply never says which check failed.
const refused = (): ReceiverError => new ReceiverError(401, 'UNAUTHORIZED', REFUSED_MESSAGE);
const notFound = (): ReceiverError => new ReceiverError(404, 'NOT_FOUND', 'The event was not found.');
const invalid = (details: FieldError[]): ReceiverError =>
  new ReceiverError(400, 'VALIDATION_ERROR', 'The request breaks the contract.', details);

function errorBody(code: string, message: string, details?: FieldError[]) {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } };
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  return typeof error.statusCode === 'number' ? error.statusCode : undefined;
}

/** Splits an api-events message such as "/data must have required property 'name'" into a path and a text. */
function toFieldError(message: string): FieldError {
  const match = /^(\S*) (.*)$/s.exec(message);
  return match ? { field: match[1] ?? '/', message: match[2] ?? '' } : { field: '/', message };
}

// List query parsers. Each returns the parsed value, or a FieldError that names its parameter.

function parseLimit(raw: unknown): number | FieldError {
  if (raw === undefined) return DEFAULT_LIMIT;
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (value >= 1 && value <= MAX_LIMIT) return value;
  return { field: 'limit', message: `must be a whole number from 1 to ${MAX_LIMIT}` };
}

function parseEventType(raw: unknown): string | undefined | FieldError {
  if (raw === undefined) return undefined;
  if (typeof raw === 'string' && (EVENT_TYPES as readonly string[]).includes(raw)) return raw;
  return { field: 'eventType', message: 'must be one of the api-events types' };
}

function parseCursor(raw: unknown): number | undefined | FieldError {
  if (raw === undefined) return undefined;
  const seq = typeof raw === 'string' && raw.length <= CURSOR_MAX_LENGTH ? decodeCursor(raw) : undefined;
  return seq ?? { field: 'cursor', message: 'must be a cursor from a previous nextCursor' };
}

function isFieldError(value: unknown): value is FieldError {
  return typeof value === 'object' && value !== null && 'field' in value;
}

/** Reads the list query into a store page query. Every bad parameter is reported with its name. */
function listQuery(input: FastifyRequest['query']): PageQuery {
  const query: Query = typeof input === 'object' && input !== null ? (input as Query) : {};
  const limit = parseLimit(query['limit']);
  const eventType = parseEventType(query['eventType']);
  const before = parseCursor(query['cursor']);

  if (isFieldError(limit) || isFieldError(eventType) || isFieldError(before)) {
    throw invalid([limit, eventType, before].filter(isFieldError));
  }
  return { limit, eventType, before };
}

/** Picks the three Svix headers of a delivery. A missing or empty one refuses the delivery. */
function svixHeadersOf(headers: IncomingHttpHeaders): SvixHeaders {
  const svixId = singleHeader(headers, 'svix-id');
  const timestamp = singleHeader(headers, 'svix-timestamp');
  const signature = singleHeader(headers, 'svix-signature');
  if (svixId === undefined || svixId === '' || timestamp === undefined || signature === undefined) {
    throw refused();
  }
  return { 'svix-id': svixId, 'svix-timestamp': timestamp, 'svix-signature': signature };
}

/** Parses the raw body and checks it against its api-events schema. */
function checkedPayload(raw: string): CheckedPayload {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw invalid([{ field: '/', message: 'must be a JSON object' }]);
  }
  const checked = validateEvent(body);
  if (!checked.valid) throw invalid(checked.errors.map(toFieldError));
  return body as CheckedPayload;
}

function toStoredEvent(svixId: string, payload: CheckedPayload, receivedAt: Date): StoredEvent {
  return {
    id: svixId,
    eventId: payload.id,
    eventType: payload.type,
    occurredAt: payload.occurredAt,
    receivedAt: receivedAt.toISOString(),
    data: payload.data,
  };
}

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

/**
 * A request log entry holds the method and the route only. The default Fastify entry
 * also holds the Host header, the client address, and the query string. A path the router
 * refuses is never logged (REQ-1204).
 */
function requestLogEntry(request: FastifyRequest): { method: string; url: string } {
  const path = request.url.split('?', 1)[0] ?? '';
  const unmatched = isRouterErrorPath(path) ? ROUTER_ERROR_PATH : path;
  return { method: request.method, url: request.routeOptions.url ?? unmatched };
}

/**
 * Answers a router error in the receiver envelope. Fastify sends a broken percent code and an
 * over-long path part to `frameworkErrors` before any route or hook runs, so the handler sets
 * nosniff itself. ADR-0032 sets the mapping. No reply or log line holds the raw path.
 */
function sendRouterError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): void {
  const send = (status: number, code: string, message: string) =>
    void reply.code(status).header('x-content-type-options', 'nosniff').send(errorBody(code, message));
  if (error.statusCode === 400) return send(400, 'VALIDATION_ERROR', 'The request cannot be read.');
  if (error.statusCode === 414) return send(404, 'NOT_FOUND', 'The route does not exist.');
  request.log.error({ code: error.code }, 'router error');
  return send(500, 'INTERNAL_ERROR', 'An internal error occurred.');
}

const CLIENT_ERROR_BODY = JSON.stringify(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
/** One fixed raw reply for every client error. It holds no part of the request. */
const CLIENT_ERROR_REPLY = [
  'HTTP/1.1 400 Bad Request',
  'Content-Type: application/json; charset=utf-8',
  `Content-Length: ${Buffer.byteLength(CLIENT_ERROR_BODY)}`,
  'X-Content-Type-Options: nosniff',
  'Connection: close',
  '',
  CLIENT_ERROR_BODY,
].join('\r\n');

/**
 * Answers malformed raw HTTP that Node refuses before Fastify routes it: a bad request line,
 * a bad header byte, an oversized header, a bad chunk. Every code gets the same 400, and 431
 * becomes 400 too (ADR-0039). A reset or unwritable socket gets no reply. The handler never
 * logs the raw bytes and never throws.
 */
export function answerClientError(error: Error & { code?: string }, socket: Duplex): void {
  try {
    if (error.code !== 'ECONNRESET' && socket.writable && !socket.destroyed) socket.write(CLIENT_ERROR_REPLY);
  } catch {
    // A socket that fails the write is destroyed below.
  }
  try {
    socket.destroy();
  } catch {
    // A socket that cannot be destroyed is already gone.
  }
}

/**
 * Node answers an HTTP/1.1 request with no Host on its own, with an empty 400 body. The receiver
 * turns that check off and makes it here, so the reply uses the receiver envelope (ADR-0039).
 */
function missingHost(request: FastifyRequest): boolean {
  const { httpVersionMajor, httpVersionMinor } = request.raw;
  const needsHost = httpVersionMajor > 1 || (httpVersionMajor === 1 && httpVersionMinor >= 1);
  return needsHost && request.headers.host === undefined;
}

function sendNoRoute(reply: FastifyReply): FastifyReply {
  return reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.'));
}

/** Creates the Fastify instance with raw-text bodies, the error envelope, and redacted logs. */
function createServer(options: AppOptions): FastifyInstance {
  // The signing secret, the auth values, and the signature headers never reach a log line.
  const redactedPaths = [
    'req.headers.authorization',
    `req.headers["${options.settings.apiKeyHeader.toLowerCase()}"]`,
    'req.headers["svix-signature"]',
    'req.headers["svix-timestamp"]',
  ];
  const logging =
    options.logger === undefined
      ? false
      : {
          level: 'info' as const,
          stream: options.logger,
          redact: redactedPaths,
          serializers: { req: requestLogEntry },
        };

  // The size limit applies while the body is read, before any auth check runs.
  const app = Fastify({
    logger: logging,
    bodyLimit: BODY_LIMIT_BYTES,
    routerOptions: { maxParamLength: MAX_PARAM_LENGTH },
    frameworkErrors: sendRouterError,
    clientErrorHandler: answerClientError,
    ...serverOptions(options.tls),
    trustProxy: options.limits?.trustedProxies ?? false,
    // A request that arrives during a stop gets its reply, not a 503 that no contract lists (ADR-0041).
    return503OnClosing: false,
  });
  addStopRule(app);

  app.addHook('onRequest', async (request, reply) => {
    if (!missingHost(request)) return;
    return reply.code(400).header('connection', 'close').send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
  });

  // An unknown route answers here, before the body parser can answer 413 for it (ADR-0043).
  app.addHook('onRequest', async (request, reply) => {
    if (request.is404) return sendNoRoute(reply);
  });

  // Every reply carries nosniff. Fastify skips onSend for router errors, so their handler sets it too (ADR-0032).
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    return payload;
  });

  // The body is kept as raw text, so the signature covers the exact bytes Svix sent.
  // The built-in JSON parser would hand over a parsed object, so the defaults go first.
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('*', { parseAs: 'string' }, (_request, body, done) => {
    done(null, body);
  });

  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ReceiverError) {
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }
    const status = statusOf(error);
    if (status === 413) {
      return reply.code(413).send(errorBody('PAYLOAD_TOO_LARGE', 'The body is over 256 KiB.'));
    }
    if (status !== undefined && status >= 400 && status < 500) {
      return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
    }
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) => sendNoRoute(reply));
  return app;
}

function registerPublicRoutes(app: FastifyInstance): void {
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));
}

/**
 * The Svix delivery route. No version prefix, because Svix calls the registered URL.
 * Check order after the body size: auth header, signature, svix-timestamp pattern, svix-id pattern,
 * repeat svix-id, schema. ADR-0022 records why, ADR-0031 adds the id check, and ADR-0037 the timestamp check.
 */
function registerDeliveryRoute(
  app: FastifyInstance,
  settings: ReceiverSettings,
  store: EventStore,
  now: () => Date,
): void {
  const verifier = new Webhook(settings.signingSecret);

  app.post('/webhooks', async (request, reply) => {
    const raw = typeof request.body === 'string' ? request.body : '';
    if (!deliveryAuthOk(settings, request.headers)) throw refused();

    const svixHeaders = svixHeadersOf(request.headers);
    try {
      // The SDK refuses a timestamp more than 5 minutes off the SDK clock. Its own error is dropped.
      verifier.verify(raw, svixHeaders);
    } catch {
      throw refused();
    }

    // The raw values stay out of the reply and the log.
    if (!TIMESTAMP_PATTERN.test(svixHeaders['svix-timestamp'])) {
      throw invalid([{ field: 'svix-timestamp', message: 'must match ^[0-9]{1,12}$' }]);
    }
    const svixId = svixHeaders['svix-id'];
    if (!EVENT_ID_PATTERN.test(svixId)) {
      throw invalid([{ field: 'svix-id', message: 'must match ^[A-Za-z0-9_-]{1,128}$' }]);
    }
    if (store.has(svixId)) return reply.code(204).send();

    const payload = checkedPayload(raw);
    // Only checked values reach the span: the verified svix-id and the schema-checked payload.
    recordDeliveryAttributes(payload, svixId);
    store.add(toStoredEvent(svixId, payload, now()));
    request.log.info({ svixId, eventType: payload.type }, 'delivery stored');
    return reply.code(204).send();
  });
}

/**
 * The read routes. They need the read token, never a delivery auth value. An address with too many
 * wrong tokens gets 429 before the token check. The delivery route has no limit, because Svix sends
 * for every partner from one address (ADR-0045).
 */
function registerReadRoutes(
  app: FastifyInstance,
  readToken: string,
  store: EventStore,
  { failures = DEFAULT_FAILURE_LIMIT, now }: NonNullable<AppOptions['limits']>,
): void {
  const failuresByAddress = createLimiter(failures, now);
  const requireReadToken = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const address = callerAddress(request.ip);
    const wait = failuresByAddress.blocked(address);
    if (wait > 0) {
      reply.header('retry-after', wait);
      throw new ReceiverError(429, RATE_LIMITED.code, RATE_LIMITED.message);
    }
    if (!readTokenOk(readToken, request.headers)) {
      // A request with no token guesses nothing, and any web page can send one, so it never counts (ADR-0045).
      if (sendsBearerToken(request.headers)) failuresByAddress.take(address);
      throw refused();
    }
  };

  app.get('/v1/events', { onRequest: requireReadToken }, async (request) => {
    const page = store.page(listQuery(request.query));
    return {
      data: page.events,
      nextCursor: page.nextSeq === undefined ? null : encodeCursor(page.nextSeq),
      stats: store.stats(),
    };
  });

  app.get<{ Params: EventParams }>('/v1/events/:id', { onRequest: requireReadToken }, async (request) => {
    const { id } = request.params;
    const event = EVENT_ID_PATTERN.test(id) ? store.get(id) : undefined;
    if (event === undefined) throw notFound();
    return event;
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

/** Builds the receiver HTTP server with one in-memory event store. */
export function buildApp(options: AppOptions): FastifyInstance {
  const { settings } = options;
  const store = new EventStore(settings.maxEvents);
  const app = createServer(options);
  withTracing(app, (app) => {
    registerPublicRoutes(app);
    registerDeliveryRoute(app, settings, store, options.now ?? (() => new Date()));
    registerReadRoutes(app, settings.readToken, store, options.limits ?? {});
  });
  return app;
}
