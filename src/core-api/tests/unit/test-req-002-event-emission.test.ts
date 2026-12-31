// REGRESSION-CANDIDATE: covers one event per core-api write and none per refused write, tagged for human review
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { validateEvent, type ApiEvent, type EventType } from '@svix-webhooks-experiment/api-events';
import { buildApp } from '../../src/app.js';
import { createInMemoryCustomerStore } from '../../src/customers.js';
import type { EventSink } from '../../src/events/sink.js';

/** An event sink that keeps every event it is handed, in order. */
function recordingSink(): EventSink & { events: ApiEvent[] } {
  const events: ApiEvent[] = [];
  return {
    events,
    enqueue(event: ApiEvent) {
      events.push(event);
    },
    async close() {},
  };
}

describe('req-002-event-emission: each successful core-api write emits one event of the matching type', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('AC-1: the 11 writes give 11 events in write order, one of each type, and each passes validateEvent', async () => {
    // A customer with an order cannot be deleted. The order therefore goes to a customer
    // seeded in the store, which emits no event, and the customer writes use another one.
    const customers = createInMemoryCustomerStore();
    const buyer = customers.create({ partnerId: 'app_2test', name: 'Seeded Buyer', email: 'buyer@example.com' });
    const events = recordingSink();
    app = await buildApp({ apiKeys: [apiKey], customers, events });
    const server = app;

    async function write(method: 'POST' | 'PATCH' | 'DELETE', url: string, status: number, payload?: object) {
      const response = await server.inject({ method, url, headers, ...(payload ? { payload } : {}) });
      expect(response.statusCode, `${method} ${url}`).toBe(status);
      return response.statusCode === 204 ? undefined : response.json();
    }

    // A category is deleted before any product links to it.
    const category = await write('POST', '/api/v1/categories', 201, { name: 'Garden', slug: 'garden' });
    await write('PATCH', `/api/v1/categories/${category.id}`, 200, { name: 'Garden tools' });
    await write('DELETE', `/api/v1/categories/${category.id}`, 204);

    const product = await write('POST', '/api/v1/products', 201, {
      name: 'Trowel',
      price: { amount: 100, currency: 'GBP' },
    });
    await write('PATCH', `/api/v1/products/${product.id}`, 200, { name: 'Steel trowel' });

    const customer = await write('POST', '/api/v1/customers', 201, { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' });
    await write('PATCH', `/api/v1/customers/${customer.id}`, 200, { name: 'Ann Smith' });
    await write('DELETE', `/api/v1/customers/${customer.id}`, 204);

    const order = await write('POST', '/api/v1/orders', 201, {
      customerId: buyer.id,
      lines: [{ productId: product.id, quantity: 2 }],
    });
    await write('PATCH', `/api/v1/orders/${order.id}/status`, 200, { status: 'paid' });

    // An order keeps a snapshot of its lines, so the product can go last.
    await write('DELETE', `/api/v1/products/${product.id}`, 204);

    const expected: EventType[] = [
      'category.created',
      'category.updated',
      'category.deleted',
      'product.created',
      'product.updated',
      'customer.created',
      'customer.updated',
      'customer.deleted',
      'order.created',
      'order.status-changed',
      'product.deleted',
    ];
    expect(events.events.map((event) => event.type)).toEqual(expected);
    for (const event of events.events) {
      expect(validateEvent(event), event.type).toEqual({ valid: true });
    }
    expect(new Set(events.events.map((event) => event.id)).size).toBe(11);
  });

  it('AC-2: order.created data equals the 201 body and order.status-changed holds pending to paid', async () => {
    const events = recordingSink();
    app = await buildApp({ apiKeys: [apiKey], events });

    const customer = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    const product = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId: customer.json().id, lines: [{ productId: product.json().id, quantity: 3 }] },
    });
    expect(created.statusCode).toBe(201);
    const moved = await app.inject({
      method: 'PATCH',
      url: `/api/v1/orders/${created.json().id}/status`,
      headers,
      payload: { status: 'paid' },
    });
    expect(moved.statusCode).toBe(200);

    const orderCreated = events.events.filter((event) => event.type === 'order.created');
    expect(orderCreated).toHaveLength(1);
    expect(orderCreated[0]?.data).toEqual(created.json());

    const statusChanged = events.events.filter((event) => event.type === 'order.status-changed');
    expect(statusChanged).toHaveLength(1);
    expect(statusChanged[0]?.data).toEqual({
      order: moved.json(),
      previousStatus: 'pending',
      status: 'paid',
    });
  });

  it('AC-3: a duplicate slug, an unknown customer, and pending to delivered give 409, 422, and 409 and no event', async () => {
    const events = recordingSink();
    app = await buildApp({ apiKeys: [apiKey], events });

    await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: 'Garden', slug: 'garden' },
    });
    const customer = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    const product = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    const order = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId: customer.json().id, lines: [{ productId: product.json().id, quantity: 1 }] },
    });
    expect(order.statusCode).toBe(201);
    // Guard against a check that passes because nothing records. The four setup writes emit four events.
    expect(events.events).toHaveLength(4);
    const before = [...events.events];

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: 'Garden again', slug: 'garden' },
    });
    const unknownCustomer = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId: randomUUID(), lines: [{ productId: product.json().id, quantity: 1 }] },
    });
    const skipped = await app.inject({
      method: 'PATCH',
      url: `/api/v1/orders/${order.json().id}/status`,
      headers,
      payload: { status: 'delivered' },
    });

    expect(duplicate.statusCode).toBe(409);
    expect(unknownCustomer.statusCode).toBe(422);
    expect(skipped.statusCode).toBe(409);
    expect(events.events).toEqual(before);
  });
});
