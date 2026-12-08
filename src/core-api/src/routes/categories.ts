import type { FastifyInstance } from 'fastify';
import type { CategoryCreate, CategoryStore, CategoryUpdate } from '../categories.js';
import type { ProductStore } from '../store.js';
import { conflict, notFound, pageBody, toRoute, type IdParams, type PageQuery, type SchemaFor } from './common.js';

const CATEGORIES = '/api/v1/categories';
const CATEGORY = '/api/v1/categories/{id}';

export interface CategoryRouteDeps {
  categories: CategoryStore;
  products: ProductStore;
  schemaFor: SchemaFor;
}

const slugTaken = () => conflict('A category with this slug already exists.');

/** Registers the category routes. A category with products cannot be deleted. */
export function registerCategoryRoutes(
  app: FastifyInstance,
  { categories, products, schemaFor }: CategoryRouteDeps,
): void {
  app.get<{ Querystring: PageQuery }>(CATEGORIES, { schema: schemaFor('GET', CATEGORIES) }, (request) => {
    const query = request.query;
    return pageBody(categories.list(query), query);
  });

  app.post<{ Body: CategoryCreate }>(CATEGORIES, { schema: schemaFor('POST', CATEGORIES) }, (request, reply) => {
    if (categories.bySlug(request.body.slug)) {
      return reply.code(409).send(slugTaken());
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
          return reply.code(409).send(slugTaken());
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
}
