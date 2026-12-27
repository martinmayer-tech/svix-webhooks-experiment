import type { Writable } from 'node:stream';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import { addStopRule } from './stop-rule.js';
import { serverOptions, type TlsSettings } from './tls.js';

export interface AppOptions {
  /** True logs to stdout at info. Tests pass a level and a stream to inspect what is logged. */
  logger?: boolean | { level: string; stream: Writable };
  /** The certificate pair (ADR-0047). Absent, the app serves HTTP. */
  tls?: TlsSettings | undefined;
}

/** The core-api error envelope (ADR-0032). */
function errorBody(code: string, message: string): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

/**
 * The request log entry names the route template, never the raw path, so a bad URL or an
 * unknown path never reaches a log line (REQ-1204). An unmatched request logs no url.
 */
function requestLogEntry(request: FastifyRequest): Record<string, unknown> {
  return {
    method: request.method,
    url: request.routeOptions.url,
    hostname: request.hostname,
    remoteAddress: request.ip,
    remotePort: request.socket?.remotePort,
  };
}

function loggerOption(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (logger === undefined || logger === false) return false;
  const serializers = { req: requestLogEntry };
  if (logger === true) return { serializers };
  return { level: logger.level, stream: logger.stream, serializers };
}

/**
 * Answers a router error, such as a path with a broken percent code. Fastify sends these to the
 * `frameworkErrors` option before any route or hook runs, so the handler sets nosniff itself.
 * A 400 gets `VALIDATION_ERROR`, as in core-api. Any other router error reads as an unknown path, and
 * leaves one line with its code, because no span covers it (REQ-2107). Tests call it with a made-up error.
 */
export function sendRouterError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): void {
  if (error.statusCode !== 400) request.log.error({ code: error.code }, 'router error');
  const body =
    error.statusCode === 400
      ? errorBody('VALIDATION_ERROR', 'The request cannot be read.')
      : errorBody('NOT_FOUND', 'No such route.');
  void reply
    .code(error.statusCode === 400 ? 400 : 404)
    .header('x-content-type-options', 'nosniff')
    .send(body);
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

/** The parts of a socket that the client error handler uses. */
export interface ClientSocket {
  readonly writable: boolean;
  readonly destroyed?: boolean;
  write(chunk: string): unknown;
  destroy(): unknown;
}

/**
 * Answers raw HTTP that Node's parser refuses before Fastify routes it (ADR-0039). Every code,
 * an oversized header included, gets one 400 in the error envelope. The reply and the log never
 * hold the request bytes. A reset or a socket that cannot take a write gets no reply. The handler
 * destroys the socket and never throws.
 */
export function answerClientError(error: Error & { code?: string }, socket: ClientSocket): void {
  try {
    if (error.code !== 'ECONNRESET' && socket.writable && socket.destroyed !== true) {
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
 * turns that check off and this hook answers it in the error envelope instead (ADR-0039).
 */
function registerHostCheck(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    const { httpVersionMajor, httpVersionMinor } = request.raw;
    const needsHost = httpVersionMajor > 1 || (httpVersionMajor === 1 && httpVersionMinor >= 1);
    if (!needsHost || request.headers.host !== undefined) return;
    return reply
      .code(400)
      .header('connection', 'close')
      .send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
  });
}

/**
 * Builds the HTTP server. Its only route is the liveness check. The route sits in a plugin
 * that loads after `tracingPlugin`, so its request lines carry the trace ids (REQ-804) while
 * `buildApp` stays synchronous. Every error reply uses the core-api envelope (ADR-0032).
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: loggerOption(options.logger),
    frameworkErrors: sendRouterError,
    clientErrorHandler: answerClientError,
    ...serverOptions(options.tls),
    return503OnClosing: false,
  });
  addStopRule(app);
  registerHostCheck(app);
  app.register(tracingPlugin);
  app.register(
    Object.assign(
      async (scope: FastifyInstance) => {
        // An unknown route gets 404 before the body parser runs, so a bad or large body on it
        // never reads as a 400 (REQ-1403). The hook sits after tracingPlugin, so the span still ends.
        scope.addHook('onRequest', async (request, reply) => {
          if (request.is404) return reply.code(404).send(errorBody('NOT_FOUND', 'No such route.'));
        });
        scope.addHook('onSend', async (_request, reply, payload) => {
          reply.header('x-content-type-options', 'nosniff');
          return payload;
        });
        scope.setErrorHandler((error: FastifyError, request, reply) => {
          const status = error.statusCode;
          if (status !== undefined && status >= 400 && status < 500) {
            return reply.code(400).send(errorBody('VALIDATION_ERROR', 'The request cannot be read.'));
          }
          request.log.error({ errorName: error.name }, 'request failed');
          return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
        });
        scope.setNotFoundHandler((_request, reply) => reply.code(404).send(errorBody('NOT_FOUND', 'No such route.')));
        scope.get('/health', async () => ({ status: 'ok' }));
      },
      { [Symbol.for('skip-override')]: true },
    ),
  );
  return app;
}
