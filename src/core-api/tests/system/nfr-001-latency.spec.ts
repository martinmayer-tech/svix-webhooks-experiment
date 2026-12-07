import { performance } from 'node:perf_hooks';
import { expect, test } from '@playwright/test';
import { authHeaders, createProduct, expectContract } from './support.js';

const SAMPLES = 200;
const P95_LIMIT_MS = 100;

test.describe('nfr-001-latency: read one product', () => {
  test('p95 of 200 sequential GET /api/v1/products/{id} calls is under 100 ms', async ({
    request,
  }) => {
    const product = await createProduct(request);
    const durations: number[] = [];

    for (let i = 0; i < SAMPLES; i += 1) {
      const start = performance.now();
      const response = await request.get(`/api/v1/products/${product.id}`, {
        headers: authHeaders(),
      });
      durations.push(performance.now() - start);
      expect(response.status()).toBe(200);
      if (i === 0) {
        await expectContract('GET', '/api/v1/products/{id}', response);
      }
    }

    const sorted = [...durations].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1] ?? Number.POSITIVE_INFINITY;
    console.log(`NFR-001 p95 = ${p95.toFixed(2)} ms over ${SAMPLES} calls`);
    test.info().annotations.push({ type: 'p95-ms', description: p95.toFixed(2) });
    expect(durations).toHaveLength(SAMPLES);
    expect(p95).toBeLessThan(P95_LIMIT_MS);
  });
});
