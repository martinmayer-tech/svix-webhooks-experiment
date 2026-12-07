import { expect, test } from '@playwright/test';
import { authHeaders, expectContract, newProductBody } from './support.js';

interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

test.describe('req-003-validation-errors: reject a bad request with one error envelope', () => {
  test('AC-1: a product with no name returns 400 VALIDATION_ERROR with a detail for name', async ({
    request,
  }) => {
    const withoutName = newProductBody();
    delete withoutName['name'];
    const response = await request.post('/api/v1/products', {
      headers: authHeaders(),
      data: withoutName,
    });
    expect(response.status()).toBe(400);
    const body = (await expectContract('POST', '/api/v1/products', response)) as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.map((detail) => detail.field)).toContain('name');
  });

  test('AC-2: a path id that is not a UUID returns 400 VALIDATION_ERROR', async ({ request }) => {
    const response = await request.get('/api/v1/products/not-a-uuid', { headers: authHeaders() });
    expect(response.status()).toBe(400);
    const body = (await expectContract('GET', '/api/v1/products/{id}', response)) as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  // AC-3 (internal fault) is not repeated here. A real server has no route that throws, so the
  // only way to cause a fault is a stub store.
  // tests/unit/test-req-003-validation-errors.test.ts covers it with a throwing store.
});
