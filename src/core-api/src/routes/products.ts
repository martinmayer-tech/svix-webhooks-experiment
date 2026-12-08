import type { FastifyInstance } from 'fastify';
import type { CategoryStore } from '../categories.js';
import type { ProductCreate, ProductStore, ProductUpdate } from '../store.js';
import { missingReference, notFound, pageBody, toRoute, type IdParams, type PageQuery, type SchemaFor } from './common.js';

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';

interface ProductQuery extends PageQuery {
  categoryId?: string;
}

export interface ProductRouteDeps {
  products: ProductStore;
  categories: CategoryStore;
  schemaFor: SchemaFor;
}

const missingCategory = () =>
  missingReference([{ field: 'categoryId', message: 'No category has this id.' }]);

/** Registers the product routes. A product may only link to a category that exists. */
export function registerProductRoutes(
  app: FastifyInstance,
  { products, categories, schemaFor }: ProductRouteDeps,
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
}
