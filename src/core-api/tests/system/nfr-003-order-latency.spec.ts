import { performance } from 'node:perf_hooks';
import { expect, test } from '@playwright/test';
import { authHeaders, createCustomer, createProduct, expectContract, type Order } from './support.js';

const SAMPLES = 200;
const P95_LIMIT_MS = 100;
const ORDERS = '/api/v1/orders';

test.describe('req-008-order-latency: 3-line order create stays under 100 ms at p95', () => {
  test('AC-1: p95 of 200 sequential 3-line POST /api/v1/orders calls is under 100 ms', async ({
    request,
  }) => {
    const products = [
      await createProduct(request),
      await createProduct(request),
      await createProduct(request),
    ];
    const customer = await createCustomer(request);
    const lines = products.map((product) => ({ productId: product.id, quantity: 1 }));
    const durations: number[] = [];

    for (let i = 0; i < SAMPLES; i += 1) {
      const start = performance.now();
      const response = await request.post(ORDERS, {
        headers: authHeaders(),
        data: { customerId: customer.id, lines },
      });
      durations.push(performance.now() - start);
      expect(response.status()).toBe(201);
      if (i === 0) {
        const order = (await expectContract('POST', ORDERS, response)) as Order;
        expect(order.lines).toHaveLength(3);
      }
    }

    const sorted = [...durations].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1] ?? Number.POSITIVE_INFINITY;
    console.log(`REQ-008 p95 = ${p95.toFixed(2)} ms over ${SAMPLES} order creates`);
    test.info().annotations.push({ type: 'p95-ms', description: p95.toFixed(2) });
    expect(durations).toHaveLength(SAMPLES);
    expect(p95).toBeLessThan(P95_LIMIT_MS);
  });
});
