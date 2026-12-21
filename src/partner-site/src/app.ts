import { readFileSync } from 'node:fs';
import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';
import Fastify, { LogController, type FastifyInstance, type FastifyReply, type FastifyRequest, type FastifyServerOptions } from 'fastify';
import type { SiteSettings } from './settings.js';

export interface AppOptions {
  settings: SiteSettings;
  /** A Fastify logger option. Tests pass one to inspect what is logged. */
  logger?: false | { level: string; stream: NodeJS.WritableStream };
}

const INDEX_HTML = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const APP_JS = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const OPENAPI_YAML = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');

function loggerOption(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (logger === false) return false;
  if (logger === undefined) return { level: 'info' };
  return { level: logger.level, stream: logger.stream };
}

/** The core-api error envelope. */
function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** The page policy: the page may load from the site and call the site and the BFF origin only. */
function pagePolicy(bffOrigin: string): string {
  return [
    "default-src 'self'",
    `connect-src 'self' ${bffOrigin}`,
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

/**
 * Logs one line per request with the method, the route, and the status code. The default
 * Fastify lines also hold the Host header, the client address, and the query string.
 */
function registerRequestLog(app: FastifyInstance): void {
  app.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url ?? request.url.split('?', 1)[0] ?? '';
    app.log.info({ method: request.method, route, statusCode: reply.statusCode }, 'request completed');
  });
}

/** True for a framework error with a 4xx status, such as a malformed or empty JSON body. */
function isClientError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return false;
  const { statusCode } = error;
  return typeof statusCode === 'number' && statusCode >= 400 && statusCode <= 499;
}

/**
 * The site takes no request body and its contract lists only 404 as an error reply, so a
 * framework client error gets the unknown-route 404 and no error-level line.
 */
function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error: unknown, _request, reply) => {
    if (isClientError(error)) {
      return reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.'));
    }
    app.log.error({ errorName: error instanceof Error ? error.name : 'unknown' }, 'request failed');
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An internal error occurred.'));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'The route does not exist.')),
  );
}

/**
 * Answers a router error, such as a path with a broken percent code. Fastify sends these to the
 * `frameworkErrors` option before any route or hook runs, so the handler sets nosniff itself.
 */
function sendRouterError(_error: unknown, _request: FastifyRequest, reply: FastifyReply): void {
  void reply
    .code(404)
    .header('x-content-type-options', 'nosniff')
    .send(errorBody('NOT_FOUND', 'The route does not exist.'));
}

/**
 * Loads tracingPlugin, then declares the routes in a plugin that shares the root scope. Fastify
 * builds a route's request logger from the factory in force when the route is declared, so the
 * routes come after the plugin and each request logger carries the trace ids. The site turns
 * off the built-in request lines, so only lines written through `request.log` show them.
 */
function withTracing(app: FastifyInstance, declareRoutes: (app: FastifyInstance) => void): void {
  void app.register(tracingPlugin);
  void app.register(
    Object.assign(async (scope: FastifyInstance) => declareRoutes(scope), { [Symbol.for('skip-override')]: true }),
  );
}

/** Builds the site HTTP server. It serves the page, its script, and its config. */
export function buildApp(options: AppOptions): FastifyInstance {
  const { bffOrigin } = options.settings;
  const policy = pagePolicy(bffOrigin);
  const config = { bffUrl: bffOrigin, eventTypes: [...EVENT_TYPES] };

  // The built-in request lines are off. registerRequestLog writes the only request line.
  const app = Fastify({
    logger: loggerOption(options.logger),
    logController: new LogController({ disableRequestLogging: true }),
    frameworkErrors: sendRouterError,
  });
  registerRequestLog(app);
  registerErrorHandlers(app);

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    return payload;
  });

  const sendPage = (reply: FastifyReply, contentType: string, body: string) =>
    reply.header('content-security-policy', policy).type(contentType).send(body);

  withTracing(app, (app) => {
    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/openapi.yaml', async (_request, reply) => reply.type('application/yaml; charset=utf-8').send(OPENAPI_YAML));

    app.get('/', async (_request, reply) => sendPage(reply, 'text/html; charset=utf-8', INDEX_HTML));

    app.get('/app.js', async (_request, reply) => sendPage(reply, 'text/javascript; charset=utf-8', APP_JS));

    app.get('/config.json', async () => config);
  });

  return app;
}
