import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  authHeaders,
  createProduct,
  expectContract,
  newProductBody,
  type Product,
} from './support.js';

const PRODUCTS = '/api/v1/products';
const PRODUCT = '/api/v1/products/{id}';

test.describe('req-001-products-crud: create, read, update, and delete one product', () => {
  test('AC-1: a posted product reads back with the same fields', async ({ request }) => {
    // The criterion's "empty store" is not assumed: the server's store is shared across tests.
    const body = newProductBody('create');
    const created = await request.post(PRODUCTS, { headers: authHeaders(), data: body });
    expect(created.status()).toBe(201);
    const product = (await expectContract('POST', PRODUCTS, created)) as Product;
    expect(product.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(product).toMatchObject(body);
    expect(Number.isNaN(Date.parse(product.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(product.updatedAt))).toBe(false);

    const read = await request.get(`${PRODUCTS}/${product.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(200);
    expect(await expectContract('GET', PRODUCT, read)).toEqual(product);
  });

  test('AC-2: a patched name returns 200 with the new name and a later updatedAt', async ({
    request,
  }) => {
    const product = await createProduct(request);
    const name = `renamed-${randomUUID()}`;

    const patched = await request.patch(`${PRODUCTS}/${product.id}`, {
      headers: authHeaders(),
      data: { name },
    });
    expect(patched.status()).toBe(200);
    const updated = (await expectContract('PATCH', PRODUCT, patched)) as Product;
    expect(updated.name).toBe(name);
    expect(updated.id).toBe(product.id);
    expect(updated.price).toEqual(product.price);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(product.updatedAt));

    const read = await request.get(`${PRODUCTS}/${product.id}`, { headers: authHeaders() });
    expect(((await expectContract('GET', PRODUCT, read)) as Product).name).toBe(name);
  });

  test('AC-3: a deleted product returns 204 with no body, then 404 NOT_FOUND', async ({
    request,
  }) => {
    const product = await createProduct(request);

    const deleted = await request.delete(`${PRODUCTS}/${product.id}`, { headers: authHeaders() });
    expect(deleted.status()).toBe(204);
    expect(await deleted.text()).toBe('');
    await expectContract('DELETE', PRODUCT, deleted);

    const read = await request.get(`${PRODUCTS}/${product.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(404);
    const error = (await expectContract('GET', PRODUCT, read)) as { error: { code: string } };
    expect(error.error.code).toBe('NOT_FOUND');
  });

  test('an unknown id returns 404 NOT_FOUND on get, patch, and delete', async ({ request }) => {
    const id = randomUUID();
    const url = `${PRODUCTS}/${id}`;
    const calls = [
      ['GET', await request.get(url, { headers: authHeaders() })],
      ['PATCH', await request.patch(url, { headers: authHeaders(), data: { name: 'x' } })],
      ['DELETE', await request.delete(url, { headers: authHeaders() })],
    ] as const;
    for (const [method, response] of calls) {
      expect(response.status(), method).toBe(404);
      const error = (await expectContract(method, PRODUCT, response)) as {
        error: { code: string };
      };
      expect(error.error.code, method).toBe('NOT_FOUND');
    }
  });
});
