import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

// Unit-level check only. The real NFR runs against a local service in a later system test.
describe('req-008-order-latency: order create stays fast enough for an interactive client', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  const REQUESTS = 200;
  const P95_LIMIT_MS = 100;
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: 200 sequential 3-line order creates have a p95 response time under 100 ms', async () => {
    const customer = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    expect(customer.statusCode).toBe(201);
    const customerId = customer.json().id;

    const productIds: string[] = [];
    for (const name of ['Trowel', 'Rake', 'Kettle']) {
      const product = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers,
        payload: { name, price: { amount: 100, currency: 'GBP' } },
      });
      expect(product.statusCode).toBe(201);
      productIds.push(product.json().id);
    }

    const payload = {
      customerId,
      lines: productIds.map((productId) => ({ productId, quantity: 1 })),
    };
    const durations: number[] = [];
    for (let i = 0; i < REQUESTS; i += 1) {
      const started = performance.now();
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers,
        payload,
      });
      durations.push(performance.now() - started);
      expect(response.statusCode).toBe(201);
    }

    const sorted = [...durations].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(0.95 * REQUESTS) - 1] ?? Number.POSITIVE_INFINITY;
    expect(p95).toBeLessThan(P95_LIMIT_MS);
  }, 60_000);
});
