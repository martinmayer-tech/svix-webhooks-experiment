import type { RouteSchema } from '../contract.js';
import { errorEnvelope, type ErrorDetail } from '../errors.js';
import type { Page } from '../store.js';

export type SchemaFor = (method: string, path: string) => RouteSchema;

export interface PageQuery {
  limit: number;
  offset: number;
}

export interface IdParams {
  id: string;
}

/** Turns an OpenAPI path such as `/api/v1/orders/{id}` into a Fastify path. */
export const toRoute = (path: string): string => path.replace('{id}', ':id');

/** Wraps one page of records in the list envelope, with links to the neighbouring pages. */
export function pageBody<T>(page: Page<T>, { limit, offset }: PageQuery) {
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

export const notFound = (what: string) => errorEnvelope('NOT_FOUND', `No such ${what}.`);
export const conflict = (message: string) => errorEnvelope('CONFLICT', message);
/** A 400 for a field that the contract alone cannot judge. */
export const invalidField = (field: string, message: string) =>
  errorEnvelope('VALIDATION_ERROR', 'The request breaks the contract.', [{ field, message }]);
export const missingReference = (details: ErrorDetail[]) =>
  errorEnvelope('REFERENCE_NOT_FOUND', 'A referenced record does not exist.', details);
