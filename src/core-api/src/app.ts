import { readFileSync } from 'node:fs';
import Fastify, { type FastifyInstance } from 'fastify';
import { createAuthHook } from './auth.js';
import { CONTRACT_PATH, loadContract, routeSchema, type Operation } from './contract.js';
import { errorEnvelope, toErrorResponse } from './errors.js';
import { createInMemoryStore, type ProductCreate, type ProductStore, type ProductUpdate } from './store.js';

export interface AppOptions {
  apiKeys: readonly string[];
  logger?: boolean;
  store?: ProductStore;
}

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';
const PRODUCT_ROUTE = '/api/v1/products/:id';
const routesByApp = new WeakMap<FastifyInstance, Operation[]>();

interface IdParams {
  id: string;
}

/** The registered routes in OpenAPI path form, without the HEAD routes Fastify adds. */
export function routeList(app: FastifyInstance): Operation[] {
  return routesByApp.get(app) ?? [];
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const apiKeys = options.apiKeys.filter((key) => key !== '');
  if (apiKeys.length === 0) {
    throw new Error('No API key is configured. Set CORE_API_KEYS to one or more keys.');
  }
  const store = options.store ?? createInMemoryStore();
  const contract = loadContract();
  const schemaFor = (method: string, path: string) => routeSchema(contract, method, path);

  const app = Fastify({
    logger: options.logger ?? false,
    ajv: {
      customOptions: {
        coerceTypes: 'array',
        useDefaults: true,
        removeAdditional: false,
        allErrors: true,
      },
    },
  });

  const routes: Operation[] = [];
  routesByApp.set(app, routes);
  app.addHook('onRoute', (route) => {
    const methods = Array.isArray(route.method) ? route.method : [route.method];
    for (const method of methods.filter((m) => m !== 'HEAD')) {
      routes.push({ method, path: route.url.replace(/:(\w+)/g, '{$1}') });
    }
  });

  app.addHook('onRequest', createAuthHook(apiKeys));
  app.setErrorHandler((error, request, reply) => {
    const { statusCode, body } = toErrorResponse(error);
    if (statusCode === 500) {
      request.log.error(error);
    }
    return reply.code(statusCode).send(body);
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorEnvelope('NOT_FOUND', 'No such route.')),
  );

  const notFound = () => errorEnvelope('NOT_FOUND', 'No such product.');

  app.get('/health', () => ({ status: 'ok' }));

  const contractText = readFileSync(CONTRACT_PATH, 'utf8');
  app.get('/openapi.yaml', (_request, reply) => reply.type('application/yaml').send(contractText));

  app.get<{ Querystring: { limit: number; offset: number } }>(
    PRODUCTS,
    { schema: schemaFor('GET', PRODUCTS) },
    (request) => {
      const { limit, offset } = request.query;
      const { items, total } = store.list({ limit, offset });
      return {
        data: items,
        pagination: {
          total,
          limit,
          offset,
          ...(offset + limit < total ? { next: offset + limit } : {}),
          ...(offset > 0 ? { previous: Math.max(0, offset - limit) } : {}),
        },
      };
    },
  );

  app.post<{ Body: ProductCreate }>(
    PRODUCTS,
    { schema: schemaFor('POST', PRODUCTS) },
    (request, reply) => reply.code(201).send(store.create(request.body)),
  );

  app.get<{ Params: IdParams }>(PRODUCT_ROUTE, { schema: schemaFor('GET', PRODUCT) }, (request, reply) => {
    const product = store.get(request.params.id);
    return product ?? reply.code(404).send(notFound());
  });

  app.patch<{ Params: IdParams; Body: ProductUpdate }>(
    PRODUCT_ROUTE,
    { schema: schemaFor('PATCH', PRODUCT) },
    (request, reply) => {
      const product = store.update(request.params.id, request.body);
      return product ?? reply.code(404).send(notFound());
    },
  );

  app.delete<{ Params: IdParams }>(
    PRODUCT_ROUTE,
    { schema: schemaFor('DELETE', PRODUCT) },
    (request, reply) =>
      store.delete(request.params.id)
        ? reply.code(204).send()
        : reply.code(404).send(notFound()),
  );

  await app.ready();
  return app;
}
