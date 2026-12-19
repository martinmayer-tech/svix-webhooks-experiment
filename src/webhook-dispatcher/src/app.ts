import Fastify, { type FastifyInstance } from 'fastify';
import { tracingPlugin } from '@svix-webhooks-experiment/tracing';

export interface AppOptions {
  logger?: boolean;
}

/**
 * Builds the HTTP server. Its only route is the liveness check. The route sits in a plugin
 * that loads after `tracingPlugin`, so its request lines carry the trace ids (REQ-804) while
 * `buildApp` stays synchronous.
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });
  app.register(tracingPlugin);
  app.register(async (routes) => {
    routes.get('/health', async () => ({ status: 'ok' }));
  });
  return app;
}
