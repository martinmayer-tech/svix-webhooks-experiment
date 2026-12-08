import { performance } from 'node:perf_hooks';
import { validateEvent } from '@svix-webhooks-experiment/api-events';
import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import {
  authHeaders,
  clearFakeEvents,
  createCategory,
  createCustomer,
  createProduct,
  failNextCalls,
  fakeEvents,
  parseDetail,
  pollUntil,
  resourceId,
  testBusName,
  type Customer,
  type FakeEntry,
  type Order,
  type Product,
} from './support.js';

// REGRESSION-CANDIDATE: covers core-api events reaching EventBridge and surviving a short outage, tagged for human review

const ARRIVAL_LIMIT_MS = 2000;
const RECOVERY_LIMIT_MS = 5000;
const RESPONSE_LIMIT_MS = 100;
// The drainer waits 200 ms, then 400 ms, before its third try. Two forced failures cost at least that.
const TWO_FAILURE_BACKOFF_MS = 600;

/** The fake's entries about the given resources. Other specs write too, so a test reads only its own. */
async function entriesFor(request: APIRequestContext, ids: Set<string>): Promise<FakeEntry[]> {
  const entries = await fakeEvents(request);
  return entries.filter((entry) => ids.has(resourceId(parseDetail(entry)) ?? ''));
}

/** Awaits a write, expects its status, and returns the parsed body. A 204 has no body. */
async function expectStatus(response: Promise<APIResponse>, status: number): Promise<unknown> {
  const settled = await response;
  expect(settled.status()).toBe(status);
  return status === 204 ? undefined : settled.json();
}

test.describe('req-005-system-event-flow: core-api events reach the fake EventBridge bus', () => {
  test('AC-1: the 11 writes put 11 entries from core-api on the test bus within 2 s, each passing validateEvent', async ({
    request,
  }) => {
    const headers = authHeaders();

    // A customer with an order cannot be deleted. The delete targets a second customer made here.
    // The test waits for that customer's event, then clears the fake, so the 11 writes start empty.
    const spare = await createCustomer(request);
    const spareArrived = await pollUntil(
      () => entriesFor(request, new Set([spare.id])),
      (entries) => entries.length === 1,
      ARRIVAL_LIMIT_MS,
    );
    expect(spareArrived).toHaveLength(1);
    await clearFakeEvents(request);

    const category = await createCategory(request);
    await expectStatus(
      request.patch(`/api/v1/categories/${category.id}`, { headers, data: { description: 'Updated.' } }),
      200,
    );
    const product = await createProduct(request, { categoryId: category.id });
    await expectStatus(
      request.patch(`/api/v1/products/${product.id}`, { headers, data: { description: 'Updated.' } }),
      200,
    );
    const customer = await createCustomer(request);
    await expectStatus(
      request.patch(`/api/v1/customers/${customer.id}`, { headers, data: { phone: '+441234567890' } }),
      200,
    );
    const order = (await expectStatus(
      request.post('/api/v1/orders', {
        headers,
        data: { customerId: customer.id, lines: [{ productId: product.id, quantity: 2 }] },
      }),
      201,
    )) as Order;
    await expectStatus(
      request.patch(`/api/v1/orders/${order.id}/status`, { headers, data: { status: 'paid' } }),
      200,
    );
    // The order keeps a snapshot of its lines, so the product can go. The category is then empty.
    await expectStatus(request.delete(`/api/v1/products/${product.id}`, { headers }), 204);
    await expectStatus(request.delete(`/api/v1/categories/${category.id}`, { headers }), 204);
    await expectStatus(request.delete(`/api/v1/customers/${spare.id}`, { headers }), 204);

    const ids = new Set([category.id, product.id, customer.id, order.id, spare.id]);
    const entries = await pollUntil(
      () => entriesFor(request, ids),
      (found) => found.length >= 11,
      ARRIVAL_LIMIT_MS,
    );

    expect(entries.map((entry) => entry.DetailType)).toEqual([
      'category.created',
      'category.updated',
      'product.created',
      'product.updated',
      'customer.created',
      'customer.updated',
      'order.created',
      'order.status-changed',
      'product.deleted',
      'category.deleted',
      'customer.deleted',
    ]);
    for (const entry of entries) {
      expect(entry.Source).toBe('core-api');
      expect(entry.EventBusName).toBe(testBusName());
      const detail = parseDetail(entry);
      expect(detail.type).toBe(entry.DetailType);
      expect(validateEvent(detail), `${entry.DetailType} Detail`).toEqual({ valid: true });
    }
  });

  test('AC-2: with the next 2 calls failing, an order returns 201 in under 100 ms and one order.created arrives later', async ({
    request,
  }) => {
    const product: Product = await createProduct(request);
    const customer: Customer = await createCustomer(request);
    // The setup events must land first, or they would use up the forced failures.
    const setup = await pollUntil(
      () => entriesFor(request, new Set([product.id, customer.id])),
      (entries) => entries.length === 2,
      ARRIVAL_LIMIT_MS,
    );
    expect(setup).toHaveLength(2);

    await failNextCalls(request, 2);
    const sentAt = Date.now();
    const start = performance.now();
    const response = await request.post('/api/v1/orders', {
      headers: authHeaders(),
      data: { customerId: customer.id, lines: [{ productId: product.id, quantity: 1 }] },
    });
    const elapsed = performance.now() - start;
    expect(response.status()).toBe(201);
    expect(elapsed).toBeLessThan(RESPONSE_LIMIT_MS);
    const order = (await response.json()) as Order;

    const arrived = await pollUntil(
      () => entriesFor(request, new Set([order.id])),
      (entries) => entries.length >= 1,
      RECOVERY_LIMIT_MS,
    );
    expect(arrived).toHaveLength(1);
    const [entry] = arrived;
    expect(entry?.DetailType).toBe('order.created');
    expect(entry && parseDetail(entry).data['id']).toBe(order.id);
    // The entry came on the third try, after the backoff for two failed calls.
    expect((entry?.receivedAt ?? 0) - sentAt).toBeGreaterThanOrEqual(TWO_FAILURE_BACKOFF_MS);
  });
});
