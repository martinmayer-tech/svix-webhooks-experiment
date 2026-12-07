import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createInMemoryStore } from '../../src/store.js';

describe('req-001-products-crud: create, read, update, and delete one product', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  const newProduct = {
    name: 'Espresso beans',
    description: 'One kilo of whole beans',
    sku: 'BEANS-1KG',
    price: { amount: 1299, currency: 'GBP' },
  };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: a posted product reads back by its id with the same fields', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: newProduct,
    });
    expect(created.statusCode).toBe(201);
    const product = created.json();
    expect(product.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(Number.isNaN(Date.parse(product.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(product.updatedAt))).toBe(false);
    expect(product).toMatchObject(newProduct);

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/products/${product.id}`,
      headers,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json()).toEqual(product);
  });

  it('AC-2: a patched name returns 200 with the new name and a later updatedAt', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/api/v1/products', headers, payload: newProduct })
    ).json();
    await sleep(5);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/products/${created.id}`,
      headers,
      payload: { name: 'Decaf beans' },
    });
    expect(patched.statusCode).toBe(200);
    const body = patched.json();
    expect(body.name).toBe('Decaf beans');
    expect(body.price).toEqual(newProduct.price);
    expect(body.id).toBe(created.id);
    expect(Date.parse(body.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it('AC-3: a deleted product returns 204 with no body, then 404 NOT_FOUND on read', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/api/v1/products', headers, payload: newProduct })
    ).json();

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/products/${created.id}`,
      headers,
    });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/products/${created.id}`,
      headers,
    });
    expect(fetched.statusCode).toBe(404);
    expect(fetched.json().error.code).toBe('NOT_FOUND');
  });

  it('AC-2: each update sets a strictly later updatedAt, even within one millisecond', () => {
    const store = createInMemoryStore();
    const product = store.create({ name: 'Kettle', price: { amount: 2999, currency: 'GBP' } });
    let previous = product.updatedAt;
    for (let i = 0; i < 50; i += 1) {
      const updated = store.update(product.id, { name: `Kettle ${i}` });
      expect(Date.parse(updated?.updatedAt ?? '')).toBeGreaterThan(Date.parse(previous));
      previous = updated?.updatedAt ?? '';
    }
  });
});
