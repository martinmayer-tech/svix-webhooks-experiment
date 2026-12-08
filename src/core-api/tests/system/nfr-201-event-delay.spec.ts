import { performance } from 'node:perf_hooks';
import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  authHeaders,
  createCustomer,
  createProduct,
  fakeEvents,
  newCategoryBody,
  newCustomerBody,
  newProductBody,
  p95,
  parseDetail,
  pollUntil,
  resourceId,
} from './support.js';

const CREATE_SAMPLES = 200;
const CREATE_P95_LIMIT_MS = 100;
const WRITES = 100;
const DELAY_P95_LIMIT_MS = 2000;
// Every write has to arrive for the p95 to mean anything. The wait allows a slow tail past the limit.
const ARRIVAL_WAIT_MS = 10_000;
const ORDERS = '/api/v1/orders';

interface SentWrite {
  id: string;
  type: string;
  sentAt: number;
}

test.describe('req-005-system-event-flow: order create latency and event delay with the publisher on', () => {
  test('AC-3: 200 sequential 3-line order creates have p95 under 100 ms, and 100 writes reach the fake with p95 under 2 s', async ({
    request,
  }) => {
    const headers = authHeaders();
    const products = [
      await createProduct(request),
      await createProduct(request),
      await createProduct(request),
    ];
    const customer = await createCustomer(request);
    const lines = products.map((product) => ({ productId: product.id, quantity: 1 }));

    const durations: number[] = [];
    for (let i = 0; i < CREATE_SAMPLES; i += 1) {
      const start = performance.now();
      const response = await request.post(ORDERS, { headers, data: { customerId: customer.id, lines } });
      durations.push(performance.now() - start);
      expect(response.status()).toBe(201);
    }
    const createP95 = p95(durations);
    console.log(`REQ-005 create p95 = ${createP95.toFixed(2)} ms over ${CREATE_SAMPLES} order creates`);

    // The 100 writes cycle through four create routes. Each response gives the id to match on.
    const writes: Array<(api: APIRequestContext) => Promise<{ id: string; type: string; status: number }>> = [
      async (api) => {
        const response = await api.post('/api/v1/products', { headers, data: newProductBody('delay') });
        return { id: ((await response.json()) as { id: string }).id, type: 'product.created', status: response.status() };
      },
      async (api) => {
        const response = await api.post('/api/v1/categories', { headers, data: newCategoryBody('delay') });
        return { id: ((await response.json()) as { id: string }).id, type: 'category.created', status: response.status() };
      },
      async (api) => {
        const response = await api.post('/api/v1/customers', { headers, data: newCustomerBody('delay') });
        return { id: ((await response.json()) as { id: string }).id, type: 'customer.created', status: response.status() };
      },
      async (api) => {
        const response = await api.post(ORDERS, { headers, data: { customerId: customer.id, lines } });
        return { id: ((await response.json()) as { id: string }).id, type: 'order.created', status: response.status() };
      },
    ];
    const sent: SentWrite[] = [];
    for (let i = 0; i < WRITES; i += 1) {
      const write = writes[i % writes.length];
      if (!write) {
        throw new Error('No write for this index.');
      }
      const sentAt = Date.now();
      const { id, type, status } = await write(request);
      expect(status).toBe(201);
      sent.push({ id, type, sentAt });
    }

    const key = (id: string, type: string) => `${type} ${id}`;
    const wanted = new Set(sent.map((write) => key(write.id, write.type)));
    const arrivals = await pollUntil(
      async () => {
        const found = new Map<string, number>();
        for (const entry of await fakeEvents(request)) {
          const entryKey = key(resourceId(parseDetail(entry)) ?? '', entry.DetailType);
          if (wanted.has(entryKey) && !found.has(entryKey)) {
            found.set(entryKey, entry.receivedAt);
          }
        }
        return found;
      },
      (found) => found.size === WRITES,
      ARRIVAL_WAIT_MS,
    );

    // A write that never arrived counts as an infinite delay, so it fails the p95 check.
    const delays = sent.map(
      (write) => (arrivals.get(key(write.id, write.type)) ?? Number.POSITIVE_INFINITY) - write.sentAt,
    );
    const delayP95 = p95(delays);
    console.log(`REQ-005 write-to-arrival p95 = ${delayP95.toFixed(2)} ms over ${WRITES} writes`);
    test.info().annotations.push(
      { type: 'create-p95-ms', description: createP95.toFixed(2) },
      { type: 'delay-p95-ms', description: delayP95.toFixed(2) },
    );

    expect(durations).toHaveLength(CREATE_SAMPLES);
    expect(createP95).toBeLessThan(CREATE_P95_LIMIT_MS);
    expect(arrivals.size).toBe(WRITES);
    expect(delayP95).toBeLessThan(DELAY_P95_LIMIT_MS);
  });
});
