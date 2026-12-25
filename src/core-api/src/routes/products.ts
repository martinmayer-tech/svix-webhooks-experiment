import type { FastifyInstance } from 'fastify';
import type { CategoryStore } from '../categories.js';
import { newEvent, type EventSink } from '../events/sink.js';
import { laterThan, type ProductCreate, type ProductStore, type ProductUpdate } from '../store.js';
import { missingReference, notFound, pageBody, toRoute, type IdParams, type PageQuery, type SchemaFor } from './common.js';

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';

interface ProductQuery extends PageQuery {
  categoryId?: string;
}

export interface ProductRouteDeps {
  products: ProductStore;
  categories: CategoryStore;
  events: EventSink;
  schemaFor: SchemaFor;
}

const missingCategory = () =>
  missingReference([{ field: 'categoryId', message: 'No category has this id.' }]);

/** Registers the product routes. A product may only link to a category that exists. */
export function registerProductRoutes(
  app: FastifyInstance,
  { products, categories, events, schemaFor }: ProductRouteDeps,
): void {
  app.get<{ Querystring: ProductQuery }>(PRODUCTS, { schema: schemaFor('GET', PRODUCTS) }, (request) => {
    const query = request.query;
    return pageBody(products.list(query), query);
  });

  app.post<{ Body: ProductCreate }>(PRODUCTS, { schema: schemaFor('POST', PRODUCTS) }, (request, reply) => {
    const { categoryId } = request.body;
    if (categoryId !== undefined && !categories.get(categoryId)) {
      return reply.code(422).send(missingCategory());
    }
    const product = products.create(request.body);
    events.enqueue(newEvent('product.created', product, product.createdAt));
    return reply.code(201).send(product);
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
      if (!product) {
        return reply.code(404).send(notFound('product'));
      }
      events.enqueue(newEvent('product.updated', product, product.updatedAt));
      return product;
    },
  );

  app.delete<{ Params: IdParams }>(
    toRoute(PRODUCT),
    { schema: schemaFor('DELETE', PRODUCT) },
    (request, reply) => {
      const { id } = request.params;
      const current = products.get(id);
      if (!current) {
        return reply.code(404).send(notFound('product'));
      }
      products.delete(id);
      const deletedAt = laterThan(current.updatedAt);
      events.enqueue(newEvent('product.deleted', { id }, deletedAt));
      return reply.code(204).send();
    },
  );
}
