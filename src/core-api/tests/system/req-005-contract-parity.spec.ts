import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { authHeaders, createProduct, expectContract, newProductBody } from './support.js';

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';
const CONTRACT_FILE = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));

test.describe('req-005-contract-parity: serve the contract and keep the routes in step', () => {
  test('AC-1: GET /openapi.yaml with no key returns the contract as application/yaml', async ({
    request,
  }) => {
    const response = await request.get('/openapi.yaml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/yaml');

    const text = await response.text();
    expect(text).toBe(readFileSync(CONTRACT_FILE, 'utf8'));
    const doc = parse(text) as { openapi: string; paths: Record<string, unknown> };
    expect(doc.openapi).toMatch(/^3\.1\./);
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining([PRODUCTS, PRODUCT]),
    );
  });

  // AC-2 (parity of contract operations and registered routes) is not repeated here. It compares
  // the routes inside the app, which HTTP cannot list.
  // tests/unit/test-req-005-contract-parity.test.ts covers it.

  test('AC-3: every response body validates against the contract for its status code', async ({
    request,
  }) => {
    const headers = authHeaders();
    const product = await createProduct(request);
    const missingId = randomUUID();
    const calls = [
      ['GET', '/health', await request.get('/health'), 200],
      ['GET', PRODUCTS, await request.get(PRODUCTS, { headers }), 200],
      ['GET', PRODUCTS, await request.get(`${PRODUCTS}?limit=0`, { headers }), 400],
      ['GET', PRODUCTS, await request.get(PRODUCTS), 401],
      [
        'POST',
        PRODUCTS,
        await request.post(PRODUCTS, { headers, data: newProductBody() }),
        201,
      ],
      ['POST', PRODUCTS, await request.post(PRODUCTS, { headers, data: {} }), 400],
      ['POST', PRODUCTS, await request.post(PRODUCTS, { data: {} }), 401],
      ['GET', PRODUCT, await request.get(`${PRODUCTS}/${product.id}`, { headers }), 200],
      ['GET', PRODUCT, await request.get(`${PRODUCTS}/not-a-uuid`, { headers }), 400],
      ['GET', PRODUCT, await request.get(`${PRODUCTS}/${product.id}`), 401],
      ['GET', PRODUCT, await request.get(`${PRODUCTS}/${missingId}`, { headers }), 404],
      [
        'PATCH',
        PRODUCT,
        await request.patch(`${PRODUCTS}/${product.id}`, { headers, data: { name: 'p' } }),
        200,
      ],
      [
        'PATCH',
        PRODUCT,
        await request.patch(`${PRODUCTS}/${product.id}`, { headers, data: {} }),
        400,
      ],
      ['PATCH', PRODUCT, await request.patch(`${PRODUCTS}/${product.id}`, { data: {} }), 401],
      [
        'PATCH',
        PRODUCT,
        await request.patch(`${PRODUCTS}/${missingId}`, { headers, data: { name: 'p' } }),
        404,
      ],
      ['DELETE', PRODUCT, await request.delete(`${PRODUCTS}/not-a-uuid`, { headers }), 400],
      ['DELETE', PRODUCT, await request.delete(`${PRODUCTS}/${product.id}`), 401],
      ['DELETE', PRODUCT, await request.delete(`${PRODUCTS}/${missingId}`, { headers }), 404],
      ['DELETE', PRODUCT, await request.delete(`${PRODUCTS}/${product.id}`, { headers }), 204],
    ] as const;

    for (const [method, path, response, status] of calls) {
      expect(response.status(), `${method} ${path}`).toBe(status);
      await expectContract(method, path, response);
    }
  });
});
