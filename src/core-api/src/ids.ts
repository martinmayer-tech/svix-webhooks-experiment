/** The parts of a request that carry ids. Fastify's request matches this shape. */
export interface IdCarrier {
  params?: unknown;
  body?: unknown;
  query?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function lowercaseFields(target: unknown, fields: readonly string[]): void {
  if (!isRecord(target)) {
    return;
  }
  for (const field of fields) {
    const value = target[field];
    if (typeof value === 'string') {
      target[field] = value.toLowerCase();
    }
  }
}

/**
 * Lowercase each id a store reads: the path `id`, the body `categoryId`, `customerId`, and
 * `lines[].productId`, and the query `categoryId` and `customerId` (ADR-0030). The stores compare
 * ids by case, and the contract's `format: uuid` accepts either case. The hook runs after the
 * schema check, so a value that breaks `format: uuid` still gets 400.
 */
export function lowercaseIds(request: IdCarrier): void {
  lowercaseFields(request.params, ['id']);
  lowercaseFields(request.body, ['categoryId', 'customerId']);
  lowercaseFields(request.query, ['categoryId', 'customerId']);
  const lines = isRecord(request.body) ? request.body['lines'] : undefined;
  if (Array.isArray(lines)) {
    for (const line of lines) {
      lowercaseFields(line, ['productId']);
    }
  }
}
