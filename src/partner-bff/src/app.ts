import { readFileSync } from 'node:fs';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { BffError, errorBody, eventNotFound, UpstreamError } from './errors.js';
import { parseListQuery } from './list-query.js';
import { createReceiverClient, type FetchLike } from './receiver-client.js';
import type { BffSettings } from './settings.js';
import { toWebhookView } from './webhook-view.js';

export type { FetchLike } from './receiver-client.js';

export interface AppOptions {
  settings: BffSettings;
  fetch?: FetchLike;
  /** A Fastify logger option. Tests pass one to inspect what is logged. */
  logger?: false | { level: string; stream: NodeJS.WritableStream };
}

const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
// Above the 128-character id limit, as in the receiver, so a longer path id reaches the pattern check, not 414.
const MAX_PARAM_LENGTH = 1024;
const REDACTED_PATHS = ['req.headers.authorization'];
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

/** Every logger redacts the inbound authorization header. */
function loggerOption(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (logger === false) return false;
  if (logger === undefined) return { level: 'info', redact: REDACTED_PATHS };
  return { level: logger.level, stream: logger.stream, redact: REDACTED_PATHS };
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  return typeof error.statusCode === 'number' ? error.statusCode : undefined;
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

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.')),
  );
}

/** CORS is one named origin, set by hand. Unset, no reply carries the header. */
function registerCors(app: FastifyInstance, allowedOrigin: string | undefined): void {
  if (allowedOrigin === undefined) return;
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('vary', 'Origin');
    if (request.headers.origin === allowedOrigin) {
      reply.header('access-control-allow-origin', allowedOrigin);
    }
    return payload;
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
  });
  registerErrorHandlers(app);
  registerCors(app, settings.allowedOrigin);

  withTracing(app, (app) => {
    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

    app.get('/v1/webhooks', async (request) => {
      const query = parseListQuery(request.query);
      const list = await receiver.listEvents('listWebhooks', query);
      return {
        data: list.data.map((event) => toWebhookView('listWebhooks', event)),
        nextCursor: list.nextCursor,
      };
    });

    app.get<{ Params: { id: string } }>('/v1/webhooks/:id', async (request) => {
      const { id } = request.params;
      // An id outside the pattern cannot be stored, so the receiver is not asked.
      if (!EVENT_ID_PATTERN.test(id)) throw eventNotFound();
      const event = await receiver.readEvent('getWebhook', id);
      if (event === undefined) throw eventNotFound();
      return toWebhookView('getWebhook', event);
    });

    app.get('/v1/summary', async () => {
      const list = await receiver.listEvents('getSummary', new URLSearchParams({ limit: '1' }));
      return {
        total: list.stats.total,
        byEventType: list.stats.byEventType,
        lastReceivedAt: list.data[0]?.receivedAt ?? null,
      };
    });
  });

  return app;
}
