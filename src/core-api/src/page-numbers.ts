/** The query fields that page a list reply (REQ-1201). */
const PAGE_FIELDS = ['limit', 'offset'] as const;

/** The `core-api` list routes that take `limit` and `offset`. */
export const LIST_ROUTES: ReadonlySet<string> = new Set([
  '/api/v1/products',
  '/api/v1/categories',
  '/api/v1/customers',
  '/api/v1/orders',
]);

const DECIMAL_DIGITS = /^[0-9]+$/;

/** An issue in the shape of an Ajv error, so `toErrorResponse` names the field. */
export interface PageNumberIssue {
  instancePath: string;
  message: string;
}

function isPageNumber(text: unknown): boolean {
  return typeof text === 'string' && DECIMAL_DIGITS.test(text) && Number.isSafeInteger(Number(text));
}

/**
 * Checks the raw query text of `limit` and `offset` before Ajv coerces it. Ajv reads text with
 * `Number`, so `Infinity`, `1e1`, and `0x10` would pass as numbers. Only decimal digits with a
 * safe whole value pass here; the schema check then applies the contract bounds. Each value of a
 * repeated key is checked. The raw value never enters the issue, so it is never logged.
 */
export function pageNumberIssue(query: unknown): PageNumberIssue | undefined {
  if (typeof query !== 'object' || query === null) {
    return undefined;
  }
  const fields = query as Record<string, unknown>;
  for (const field of PAGE_FIELDS) {
    const raw = fields[field];
    if (raw === undefined) {
      continue;
    }
    const values: unknown[] = Array.isArray(raw) ? raw : [raw];
    if (!values.every(isPageNumber)) {
      return { instancePath: `/${field}`, message: 'must be a whole number in decimal digits' };
    }
  }
  return undefined;
}

/** A validation error that `toErrorResponse` maps to 400 `VALIDATION_ERROR` with one detail. */
export function pageNumberError(issue: PageNumberIssue): Error {
  return Object.assign(new Error('The request breaks the contract.'), {
    statusCode: 400,
    validation: [issue],
    validationContext: 'querystring',
  });
}
