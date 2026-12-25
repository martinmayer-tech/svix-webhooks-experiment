import type { Writable } from 'node:stream';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';

export interface AppOptions {
  /** True logs to stdout at info. Tests pass a level and a stream to inspect what is logged. */
  logger?: boolean | { level: string; stream: Writable };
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
 * A 400 gets `VALIDATION_ERROR`, as in core-api. Any other router error reads as an unknown path.
 */
function sendRouterError(error: FastifyError, _request: FastifyRequest, reply: FastifyReply): void {
  const body =
    error.statusCode === 400
      ? errorBody('VALIDATION_ERROR', 'The request cannot be read.')
      : errorBody('NOT_FOUND', 'No such route.');
  void reply
    .code(error.statusCode === 400 ? 400 : 404)
    .header('x-content-type-options', 'nosniff')
    .send(body);
}

/**
 * Builds the HTTP server. Its only route is the liveness check. The route sits in a plugin
 * that loads after `tracingPlugin`, so its request lines carry the trace ids (REQ-804) while
 * `buildApp` stays synchronous. Every error reply uses the core-api envelope (ADR-0032).
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: loggerOption(options.logger), frameworkErrors: sendRouterError });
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
