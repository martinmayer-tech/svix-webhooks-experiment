// REQ-1501 core-api part: an id with a urn:uuid: prefix gets 400, and a plain id in either case works (ADR-0043).

import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

interface ErrorReply {
  error: { code: string; details?: { field: string; message: string }[] };
}

describe('req-1501-strict-uuid-ids: core-api takes only a plain 36-character UUID', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;
  let categoryId: string;
  let customerId: string;
  let productId: string;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    categoryId = await create('/api/v1/categories', { name: 'Tools', slug: 'tools' });
    customerId = await create('/api/v1/customers', { partnerId: 'app_2test', name: 'Ada', email: 'ada@example.com' });
    productId = await create('/api/v1/products', { ...product(), categoryId });
  });

  afterEach(async () => {
    await app?.close();
  });

  const product = () => ({ name: 'Saw', price: { amount: 100, currency: 'GBP' } });
  const prefixed = (id: string) => `urn:uuid:${id}`;

  async function create(url: string, payload: Record<string, unknown>): Promise<string> {
    const response = await app.inject({ method: 'POST', url, headers, payload });
    expect(response.statusCode, response.body).toBe(201);
    return (response.json() as { id: string }).id;
  }

  async function expectRefused(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, field: string, payload?: object) {
    const response = await app.inject({ method, url, headers, ...(payload ? { payload } : {}) });
    const label = `${method} ${url} ${JSON.stringify(payload)}`;
    expect(response.statusCode, label).toBe(400);
    const { error } = response.json() as ErrorReply;
    expect(error.code, label).toBe('VALIDATION_ERROR');
    expect(error.details?.map((detail) => detail.field), label).toEqual([field]);
  }

  it('AC-1: refuses a prefixed id in each query filter', async () => {
    await expectRefused('GET', `/api/v1/products?categoryId=${prefixed(categoryId)}`, 'categoryId');
    await expectRefused('GET', `/api/v1/orders?customerId=${prefixed(customerId)}`, 'customerId');
    await expectRefused('GET', `/api/v1/products?categoryId=${prefixed(categoryId).toUpperCase()}`, 'categoryId');
  });

  it('AC-1: refuses a prefixed id in a path', async () => {
    for (const [name, id] of [['products', productId], ['categories', categoryId], ['customers', customerId]] as const) {
      await expectRefused('GET', `/api/v1/${name}/${prefixed(id)}`, 'id');
      await expectRefused('DELETE', `/api/v1/${name}/${prefixed(id)}`, 'id');
    }
    await expectRefused('PATCH', `/api/v1/orders/${prefixed(randomUUID())}/status`, 'id', { status: 'paid' });
  });

  it('AC-1: refuses a prefixed id in a product body and an order', async () => {
    await expectRefused('POST', '/api/v1/products', 'categoryId', { ...product(), categoryId: prefixed(categoryId) });
    await expectRefused('PATCH', `/api/v1/products/${productId}`, 'categoryId', { categoryId: prefixed(categoryId) });
    await expectRefused('POST', '/api/v1/orders', 'lines.0.productId', {
      customerId,
      lines: [{ productId: prefixed(productId), quantity: 1 }],
    });
    await expectRefused('POST', '/api/v1/orders', 'customerId', {
      customerId: prefixed(customerId),
      lines: [{ productId, quantity: 1 }],
    });
  });

  it('AC-1: refuses a UUID with braces, a space, a line break, or no hyphens', async () => {
    for (const id of [`{${categoryId}}`, ` ${categoryId}`, `${categoryId}\n`, categoryId.replaceAll('-', '')]) {
      await expectRefused('GET', `/api/v1/products?categoryId=${encodeURIComponent(id)}`, 'categoryId');
    }
  });

  it('AC-2: a plain id in lower case and in upper case finds the product', async () => {
    for (const id of [categoryId.toLowerCase(), categoryId.toUpperCase()]) {
      const response = await app.inject({ method: 'GET', url: `/api/v1/products?categoryId=${id}`, headers });
      expect(response.statusCode, id).toBe(200);
      expect((response.json() as { data: { id: string }[] }).data.map((item) => item.id), id).toEqual([productId]);
    }
  });
});
