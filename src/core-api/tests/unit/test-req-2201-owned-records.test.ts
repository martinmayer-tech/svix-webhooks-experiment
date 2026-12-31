import { randomUUID } from 'node:crypto';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import { validateEvent } from '@svix-webhooks-experiment/api-events';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

const FIRST = 'app_2first';
const SECOND = 'app_2second';

interface ErrorReply {
  error: { code: string; details?: { field: string }[] };
}

describe('req-2201-owned-records: each customer and order names its partner', () => {
  const headers = { 'x-api-key': randomUUID() };
  const events: ApiEvent[] = [];
  let app: FastifyInstance;

  beforeEach(async () => {
    events.length = 0;
    const sink = { enqueue: (event: ApiEvent) => void events.push(event), close: async () => {} };
    app = await buildApp({ apiKeys: [headers['x-api-key']], events: sink });
  });
  afterEach(() => app.close());

  const call = (method: 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/api/v1/${url}`, headers, ...(payload ? { payload } : {}) });

  it('AC-1: a customer keeps its partnerId, and its order takes the same one', async () => {
    const created = await call('POST', 'customers', { partnerId: FIRST, name: 'Ann', email: 'ann@example.com' });
    expect(created.statusCode).toBe(201);
    const customer = created.json<{ id: string; partnerId: string }>();
    expect(customer.partnerId).toBe(FIRST);
    const product = (await call('POST', 'products', { name: 'Tea', price: { amount: 1, currency: 'GBP' } })).json<{ id: string }>();
    const lines = [{ productId: product.id, quantity: 1 }];
    const order = await call('POST', 'orders', { customerId: customer.id, lines });
    expect(order.json()).toMatchObject({ customerId: customer.id, partnerId: FIRST });
  });

  it.each([
    ['no partnerId', undefined],
    ['an empty partnerId', ''],
    ['a partnerId with a space', 'app_ 1'],
    ['a partnerId that is no application id', 'partner-1'],
  ])('AC-2: a create with %s gets 400 that names partnerId', async (_label, partnerId) => {
    const reply = await call('POST', 'customers', { name: 'Ann', email: 'ann@example.com', ...(partnerId === undefined ? {} : { partnerId }) });
    expect(reply.statusCode).toBe(400);
    expect(reply.json<ErrorReply>().error.details?.map((detail) => detail.field)).toEqual(['partnerId']);
    expect(events).toEqual([]);
  });

  it('AC-2: an update cannot move a customer to another partner, and an order create cannot name one', async () => {
    const { id } = (await call('POST', 'customers', { partnerId: FIRST, name: 'Ann', email: 'ann@example.com' })).json<{ id: string }>();
    const moved = await call('PATCH', `customers/${id}`, { partnerId: SECOND });
    expect(moved.statusCode).toBe(400);
    expect(moved.json<ErrorReply>().error.details?.map((detail) => detail.field)).toEqual(['partnerId']);
    const order = await call('POST', 'orders', { customerId: id, partnerId: SECOND, lines: [{ productId: randomUUID(), quantity: 1 }] });
    expect(order.statusCode).toBe(400);
  });

  it('AC-3: an email is unique within one partner only, on a create and on an update', async () => {
    const create = (partnerId: string, email: string) => call('POST', 'customers', { partnerId, name: 'Ann', email });
    expect((await create(FIRST, 'ann@example.com')).statusCode).toBe(201);
    expect((await create(SECOND, 'ann@example.com')).statusCode).toBe(201);
    expect((await create(SECOND, 'ANN@example.com')).statusCode).toBe(409);
    const other = (await create(FIRST, 'bob@example.com')).json<{ id: string }>();
    expect((await call('PATCH', `customers/${other.id}`, { email: 'Ann@example.com' })).statusCode).toBe(409);
    expect((await create(SECOND, 'eve@example.com')).statusCode).toBe(201);
    expect((await call('PATCH', `customers/${other.id}`, { email: 'eve@example.com' })).statusCode).toBe(200);
  });

  it('REQ-2204 AC-2: each customer and order event names the partner of its record, and a catalogue event names none', async () => {
    const product = (await call('POST', 'products', { name: 'Tea', price: { amount: 1, currency: 'GBP' } })).json<{ id: string }>();
    const customer = (await call('POST', 'customers', { partnerId: SECOND, name: 'Ann', email: 'ann@example.com' })).json<{ id: string }>();
    await call('PATCH', `customers/${customer.id}`, { name: 'Ann Two' });
    const lines = [{ productId: product.id, quantity: 1 }];
    const order = (await call('POST', 'orders', { customerId: customer.id, lines })).json<{ id: string }>();
    await call('PATCH', `orders/${order.id}/status`, { status: 'paid' });
    const spare = (await call('POST', 'customers', { partnerId: FIRST, name: 'Bob', email: 'bob@example.com' })).json<{ id: string }>();
    await call('DELETE', `customers/${spare.id}`);
    expect(events.map((event) => [event.type, (event as { partnerId?: string }).partnerId])).toEqual([
      ['product.created', undefined],
      ['customer.created', SECOND],
      ['customer.updated', SECOND],
      ['order.created', SECOND],
      ['order.status-changed', SECOND],
      ['customer.created', FIRST],
      ['customer.deleted', FIRST],
    ]);
    for (const event of events) expect(validateEvent(event), event.type).toEqual({ valid: true });
  });
});
