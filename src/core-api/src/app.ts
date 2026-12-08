import { readFileSync } from 'node:fs';
import Fastify, { type FastifyInstance } from 'fastify';
import { createAuthHook } from './auth.js';
import { createInMemoryCategoryStore, type CategoryCreate, type CategoryStore, type CategoryUpdate } from './categories.js';
import { CONTRACT_PATH, loadContract, routeSchema, type Operation } from './contract.js';
import { createInMemoryCustomerStore, type CustomerCreate, type CustomerStore, type CustomerUpdate } from './customers.js';
import { errorEnvelope, toErrorResponse, type ErrorDetail } from './errors.js';
import { canMove, createInMemoryOrderStore, type OrderLine, type OrderStatus, type OrderStore } from './orders.js';
import {
  createInMemoryStore,
  type Page,
  type Product,
  type ProductCreate,
  type ProductStore,
  type ProductUpdate,
} from './store.js';
import { contractValidator } from './validator.js';

export interface AppOptions {
  apiKeys: readonly string[];
  logger?: boolean;
  store?: ProductStore;
  categories?: CategoryStore;
  customers?: CustomerStore;
  orders?: OrderStore;
}

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';
const CATEGORIES = '/api/v1/categories';
const CATEGORY = '/api/v1/categories/{id}';
const CUSTOMERS = '/api/v1/customers';
const CUSTOMER = '/api/v1/customers/{id}';
const ORDERS = '/api/v1/orders';
const ORDER = '/api/v1/orders/{id}';
const ORDER_STATUS = '/api/v1/orders/{id}/status';
const toRoute = (path: string): string => path.replace('{id}', ':id');
const routesByApp = new WeakMap<FastifyInstance, Operation[]>();

interface IdParams {
  id: string;
}

interface PageQuery {
  limit: number;
  offset: number;
}

interface ProductQuery extends PageQuery {
  categoryId?: string;
}

interface OrderQuery extends PageQuery {
  customerId?: string;
}

interface OrderLineBody {
  productId: string;
  quantity: number;
}

interface OrderCreateBody {
  customerId: string;
  lines: OrderLineBody[];
}

/** The registered routes in OpenAPI path form, without the HEAD routes Fastify adds. */
export function routeList(app: FastifyInstance): Operation[] {
  return routesByApp.get(app) ?? [];
}

function pageBody<T>(page: Page<T>, limit: number, offset: number) {
  return {
    data: page.items,
    pagination: {
      total: page.total,
      limit,
      offset,
      ...(offset + limit < page.total ? { next: offset + limit } : {}),
      ...(offset > 0 ? { previous: Math.max(0, offset - limit) } : {}),
    },
  };
}

const notFound = (what: string) => errorEnvelope('NOT_FOUND', `No such ${what}.`);
const conflict = (message: string) => errorEnvelope('CONFLICT', message);
const missingReference = (details: ErrorDetail[]) =>
  errorEnvelope('REFERENCE_NOT_FOUND', 'A referenced record does not exist.', details);
const missingCategory = () =>
  missingReference([{ field: 'categoryId', message: 'No category has this id.' }]);

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const apiKeys = options.apiKeys.filter((key) => key !== '');
  if (apiKeys.length === 0) {
    throw new Error('No API key is configured. Set CORE_API_KEYS to one or more keys.');
  }
  const products = options.store ?? createInMemoryStore();
  const categories = options.categories ?? createInMemoryCategoryStore();
  const customers = options.customers ?? createInMemoryCustomerStore();
  const orders = options.orders ?? createInMemoryOrderStore();
  const contract = loadContract();
  const schemaFor = (method: string, path: string) => routeSchema(contract, method, path);

  const app = Fastify({ logger: options.logger ?? false });
  app.setValidatorCompiler(contractValidator);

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

  app.get('/health', () => ({ status: 'ok' }));

  const contractText = readFileSync(CONTRACT_PATH, 'utf8');
  app.get('/openapi.yaml', (_request, reply) => reply.type('application/yaml').send(contractText));

  // Products

  app.get<{ Querystring: ProductQuery }>(
    PRODUCTS,
    { schema: schemaFor('GET', PRODUCTS) },
    (request) => {
      const { limit, offset, categoryId } = request.query;
      return pageBody(products.list({ limit, offset, categoryId }), limit, offset);
    },
  );

  app.post<{ Body: ProductCreate }>(PRODUCTS, { schema: schemaFor('POST', PRODUCTS) }, (request, reply) => {
    const { categoryId } = request.body;
    if (categoryId !== undefined && !categories.get(categoryId)) {
      return reply.code(422).send(missingCategory());
    }
    return reply.code(201).send(products.create(request.body));
  });

  app.get<{ Params: IdParams }>(toRoute(PRODUCT), { schema: schemaFor('GET', PRODUCT) }, (request, reply) => {
    const product = products.get(request.params.id);
    return product ?? reply.code(404).send(notFound('product'));
  });

  app.patch<{ Params: IdParams; Body: ProductUpdate }>(
    toRoute(PRODUCT),
    { schema: schemaFor('PATCH', PRODUCT) },
    (request, reply) => {
      const { id } = request.params;
      const { categoryId } = request.body;
      if (!products.get(id)) {
        return reply.code(404).send(notFound('product'));
      }
      if (typeof categoryId === 'string' && !categories.get(categoryId)) {
        return reply.code(422).send(missingCategory());
      }
      const product = products.update(id, request.body);
      return product ?? reply.code(404).send(notFound('product'));
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(PRODUCT),
    { schema: schemaFor('DELETE', PRODUCT) },
    (request, reply) =>
      products.delete(request.params.id)
        ? reply.code(204).send()
        : reply.code(404).send(notFound('product')),
  );

  // Categories

  app.get<{ Querystring: PageQuery }>(CATEGORIES, { schema: schemaFor('GET', CATEGORIES) }, (request) => {
    const { limit, offset } = request.query;
    return pageBody(categories.list({ limit, offset }), limit, offset);
  });

  app.post<{ Body: CategoryCreate }>(CATEGORIES, { schema: schemaFor('POST', CATEGORIES) }, (request, reply) => {
    if (categories.bySlug(request.body.slug)) {
      return reply.code(409).send(conflict('A category with this slug already exists.'));
    }
    return reply.code(201).send(categories.create(request.body));
  });

  app.get<{ Params: IdParams }>(toRoute(CATEGORY), { schema: schemaFor('GET', CATEGORY) }, (request, reply) => {
    const category = categories.get(request.params.id);
    return category ?? reply.code(404).send(notFound('category'));
  });

  app.patch<{ Params: IdParams; Body: CategoryUpdate }>(
    toRoute(CATEGORY),
    { schema: schemaFor('PATCH', CATEGORY) },
    (request, reply) => {
      const { id } = request.params;
      const { slug } = request.body;
      if (!categories.get(id)) {
        return reply.code(404).send(notFound('category'));
      }
      if (slug !== undefined) {
        const holder = categories.bySlug(slug);
        if (holder && holder.id !== id) {
          return reply.code(409).send(conflict('A category with this slug already exists.'));
        }
      }
      const category = categories.update(id, request.body);
      return category ?? reply.code(404).send(notFound('category'));
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(CATEGORY),
    { schema: schemaFor('DELETE', CATEGORY) },
    (request, reply) => {
      const { id } = request.params;
      if (!categories.get(id)) {
        return reply.code(404).send(notFound('category'));
      }
      if (products.list({ limit: 1, offset: 0, categoryId: id }).total > 0) {
        return reply.code(409).send(conflict('The category still has products.'));
      }
      categories.delete(id);
      return reply.code(204).send();
    },
  );

  // Customers

  app.get<{ Querystring: PageQuery }>(CUSTOMERS, { schema: schemaFor('GET', CUSTOMERS) }, (request) => {
    const { limit, offset } = request.query;
    return pageBody(customers.list({ limit, offset }), limit, offset);
  });

  app.post<{ Body: CustomerCreate }>(CUSTOMERS, { schema: schemaFor('POST', CUSTOMERS) }, (request, reply) => {
    if (customers.byEmail(request.body.email)) {
      return reply.code(409).send(conflict('A customer with this email already exists.'));
    }
    return reply.code(201).send(customers.create(request.body));
  });

  app.get<{ Params: IdParams }>(toRoute(CUSTOMER), { schema: schemaFor('GET', CUSTOMER) }, (request, reply) => {
    const customer = customers.get(request.params.id);
    return customer ?? reply.code(404).send(notFound('customer'));
  });

  app.patch<{ Params: IdParams; Body: CustomerUpdate }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('PATCH', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      const { email } = request.body;
      if (!customers.get(id)) {
        return reply.code(404).send(notFound('customer'));
      }
      if (email !== undefined) {
        const holder = customers.byEmail(email);
        if (holder && holder.id !== id) {
          return reply.code(409).send(conflict('A customer with this email already exists.'));
        }
      }
      const customer = customers.update(id, request.body);
      return customer ?? reply.code(404).send(notFound('customer'));
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(CUSTOMER),
    { schema: schemaFor('DELETE', CUSTOMER) },
    (request, reply) => {
      const { id } = request.params;
      if (!customers.get(id)) {
        return reply.code(404).send(notFound('customer'));
      }
      if (orders.list({ limit: 1, offset: 0, customerId: id }).total > 0) {
        return reply.code(409).send(conflict('The customer still has orders.'));
      }
      customers.delete(id);
      return reply.code(204).send();
    },
  );

  // Orders

  app.get<{ Querystring: OrderQuery }>(ORDERS, { schema: schemaFor('GET', ORDERS) }, (request) => {
    const { limit, offset, customerId } = request.query;
    return pageBody(orders.list({ limit, offset, customerId }), limit, offset);
  });

  app.post<{ Body: OrderCreateBody }>(ORDERS, { schema: schemaFor('POST', ORDERS) }, (request, reply) => {
    const { customerId, lines } = request.body;

    // Every check runs before the write, and no await sits between them, so a refused order writes nothing.
    const details: ErrorDetail[] = [];
    if (!customers.get(customerId)) {
      details.push({ field: 'customerId', message: 'No customer has this id.' });
    }
    const priced: { line: OrderLineBody; product: Product }[] = [];
    lines.forEach((line, index) => {
      const product = products.get(line.productId);
      if (product) {
        priced.push({ line, product });
      } else {
        details.push({ field: `lines.${index}.productId`, message: 'No product has this id.' });
      }
    });
    if (details.length > 0) {
      return reply.code(422).send(missingReference(details));
    }

    const currencies = new Set(priced.map(({ product }) => product.price.currency));
    if (currencies.size > 1) {
      return reply
        .code(422)
        .send(errorEnvelope('CURRENCY_MISMATCH', 'All lines of an order must share one currency.'));
    }
    const [first] = priced;
    if (!first) {
      return reply.code(422).send(errorEnvelope('VALIDATION_ERROR', 'An order needs at least one line.'));
    }

    const orderLines: OrderLine[] = priced.map(({ line, product }) => {
      const unitPrice = { amount: product.price.amount, currency: product.price.currency };
      return {
        productId: line.productId,
        name: product.name,
        quantity: line.quantity,
        unitPrice,
        lineTotal: { amount: unitPrice.amount * line.quantity, currency: unitPrice.currency },
      };
    });
    const amount = orderLines.reduce((sum, line) => sum + line.lineTotal.amount, 0);
    if (amount > Number.MAX_SAFE_INTEGER) {
      return reply
        .code(422)
        .send(errorEnvelope('VALIDATION_ERROR', 'The order total is too large.'));
    }

    return reply.code(201).send(
      orders.create({
        customerId,
        lines: orderLines,
        total: { amount, currency: first.product.price.currency },
      }),
    );
  });

  app.get<{ Params: IdParams }>(toRoute(ORDER), { schema: schemaFor('GET', ORDER) }, (request, reply) => {
    const order = orders.get(request.params.id);
    return order ?? reply.code(404).send(notFound('order'));
  });

  app.patch<{ Params: IdParams; Body: { status: OrderStatus } }>(
    toRoute(ORDER_STATUS),
    { schema: schemaFor('PATCH', ORDER_STATUS) },
    (request, reply) => {
      const { id } = request.params;
      const { status } = request.body;
      const order = orders.get(id);
      if (!order) {
        return reply.code(404).send(notFound('order'));
      }
      if (!canMove(order.status, status)) {
        return reply
          .code(409)
          .send(
            errorEnvelope(
              'INVALID_STATUS_TRANSITION',
              `An order cannot move from ${order.status} to ${status}.`,
            ),
          );
      }
      const updated = orders.setStatus(id, status);
      return updated ?? reply.code(404).send(notFound('order'));
    },
  );

  await app.ready();
  return app;
}
