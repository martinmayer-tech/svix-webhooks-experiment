import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

interface ListedProduct {
  id: string;
  name: string;
  createdAt: string;
}

describe('req-002-list-pagination: list products with offset pagination', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  async function createProducts(count: number): Promise<void> {
    for (let n = 1; n <= count; n += 1) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers,
        payload: { name: `Product ${n}`, price: { amount: 100 * n, currency: 'GBP' } },
      });
      expect(res.statusCode).toBe(201);
    }
  }

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: an empty store lists 200 with empty data and total 0', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/products', headers });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.pagination.total).toBe(0);
    expect(body.pagination.limit).toBe(20);
    expect(body.pagination.offset).toBe(0);
    expect(body.pagination).not.toHaveProperty('next');
    expect(body.pagination).not.toHaveProperty('previous');
  });

  it('AC-2: limit=2&offset=2 over 5 products holds the third and fourth, next 4, previous 0', async () => {
    await createProducts(5);

    const all = (
      await app.inject({ method: 'GET', url: '/api/v1/products?limit=100', headers })
    ).json();
    const sorted = [...(all.data as ListedProduct[])].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    expect(all.data).toHaveLength(5);
    expect(all.data).toEqual(sorted);

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/products?limit=2&offset=2',
      headers,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual(all.data.slice(2, 4));
    expect(body.pagination).toEqual({ total: 5, limit: 2, offset: 2, next: 4, previous: 0 });
  });

  it('AC-3: limit=0 returns 400 VALIDATION_ERROR', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/products?limit=0', headers });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});
