import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, routeList } from '../../src/app.js';
import { checkAgainstContract } from './contract-validator.js';

const FIRST = { partnerId: 'app_2first', key: randomUUID() };
const SECOND = { partnerId: 'app_2second', key: randomUUID() };
const SPARE_KEY = randomUUID();
const OPERATOR = randomUUID();

type Method = 'GET' | 'HEAD' | 'POST' | 'PATCH' | 'DELETE';
interface Page {
  data: { id: string; partnerId: string }[];
  pagination: { total: number };
}

describe('req-2202-partner-keys: a partner key reaches the records of its partner only', () => {
  let app: FastifyInstance;
  let productId: string;
  let mine: { customer: string; order: string };
  let theirs: { customer: string; order: string };

  const call = (key: string, method: Method, path: string, payload?: object): Promise<LightMyRequestResponse> =>
    app.inject({ method, url: `/api/v1/${path}`, headers: { 'x-api-key': key }, ...(payload ? { payload } : {}) });

  async function seed(key: string, email: string) {
    const customer = await call(key, 'POST', 'customers', { name: 'Ann', email });
    expect(customer.statusCode).toBe(201);
    const customerId = customer.json<{ id: string }>().id;
    const order = await call(key, 'POST', 'orders', { customerId, lines: [{ productId, quantity: 1 }] });
    expect(order.statusCode).toBe(201);
    return { customer: customerId, order: order.json<{ id: string }>().id };
  }

  beforeEach(async () => {
    app = await buildApp({
      apiKeys: [OPERATOR],
      partnerKeys: [FIRST, SECOND, { partnerId: FIRST.partnerId, key: SPARE_KEY }],
    });
    const product = await call(OPERATOR, 'POST', 'products', { name: 'Tea', price: { amount: 1, currency: 'GBP' } });
    productId = product.json<{ id: string }>().id;
    mine = await seed(FIRST.key, 'ann@example.com');
    theirs = await seed(SECOND.key, 'ann@example.com');
  });
  afterEach(() => app.close());

  it.each(['customers', 'orders'])('AC-1: each partner lists its own %s with its own total', async (path) => {
    for (const { partnerId, key } of [FIRST, SECOND]) {
      const page = (await call(key, 'GET', path)).json<Page>();
      expect(page.data.map((record) => record.partnerId)).toEqual([partnerId]);
      expect(page.pagination.total).toBe(1);
    }
    expect((await call(OPERATOR, 'GET', path)).json<Page>().pagination.total).toBe(2);
  });

  it('AC-1: a partner reads and changes its own records, and the operator reaches all', async () => {
    for (const key of [FIRST.key, OPERATOR]) {
      expect((await call(key, 'GET', `customers/${mine.customer}`)).statusCode).toBe(200);
      expect((await call(key, 'PATCH', `customers/${mine.customer}`, { name: 'Ann Two' })).statusCode).toBe(200);
      expect((await call(key, 'GET', `orders/${mine.order}`)).statusCode).toBe(200);
      expect((await call(key, 'GET', `orders?customerId=${mine.customer}`)).json<Page>().pagination.total).toBe(1);
    }
    expect((await call(FIRST.key, 'PATCH', `orders/${mine.order}/status`, { status: 'paid' })).statusCode).toBe(200);
    const spare = await call(FIRST.key, 'POST', 'customers', { partnerId: FIRST.partnerId, name: 'Bob', email: 'bob@example.com' });
    expect(spare.json()).toMatchObject({ partnerId: FIRST.partnerId });
    expect((await call(FIRST.key, 'DELETE', `customers/${spare.json<{ id: string }>().id}`)).statusCode).toBe(204);
  });

  it('AC-1: a create that names another partner gets 400', async () => {
    const reply = await call(FIRST.key, 'POST', 'customers', { partnerId: SECOND.partnerId, name: 'Eve', email: 'eve@example.com' });
    expect(reply.statusCode).toBe(400);
    expect(reply.json<{ error: { details: { field: string }[] } }>().error.details[0]?.field).toBe('partnerId');
    expect(reply.body).not.toContain(SECOND.partnerId);
  });

  it('AC-2: a foreign id gives the reply of an unknown id on every customer and order route', async () => {
    const lines = [{ productId, quantity: 1 }];
    const probes: [Method, (ids: typeof mine) => string, ((ids: typeof mine) => object)?][] = [
      ['GET', (ids) => `customers/${ids.customer}`],
      ['HEAD', (ids) => `customers/${ids.customer}`],
      ['PATCH', (ids) => `customers/${ids.customer}`, () => ({ email: 'ann@example.com' })],
      ['DELETE', (ids) => `customers/${ids.customer}`],
      ['GET', (ids) => `orders/${ids.order}`],
      ['GET', (ids) => `orders?customerId=${ids.customer}`],
      ['PATCH', (ids) => `orders/${ids.order}/status`, () => ({ status: 'paid' })],
      ['PATCH', (ids) => `orders/${ids.order}/status`, () => ({ status: 'delivered' })],
      ['POST', () => 'orders', (ids) => ({ customerId: ids.customer, lines })],
    ];
    // A route that nobody added to the list above fails here, so each one gets a foreign id.
    const template = (path: string) => `/api/v1/${path.replace(/\?.*/, '').replace(/\/[0-9a-f-]{36}/, '/{id}')}`;
    const probed = new Set(probes.map(([method, path]) => `${method} ${template(path(theirs))}`));
    const owned = routeList(app).filter(({ path }) => /^\/api\/v1\/(customers|orders)/.test(path));
    const uncovered = owned.map(({ method, path }) => `${method} ${path}`).filter((route) => !probed.has(route));
    // These two take no id. AC-1 covers them.
    expect(uncovered.sort()).toEqual(['GET /api/v1/customers', 'POST /api/v1/customers']);

    const unknown = { customer: randomUUID(), order: randomUUID() };
    for (const [method, path, body] of probes) {
      const foreign = await call(FIRST.key, method, path(theirs), body?.(theirs));
      const missing = await call(FIRST.key, method, path(unknown), body?.(unknown));
      expect([foreign.statusCode, foreign.body], `${method} ${path(theirs)}`).toEqual([missing.statusCode, missing.body]);
    }
    expect((await call(SECOND.key, 'GET', `orders/${theirs.order}`)).json()).toMatchObject({ status: 'pending' });
    expect((await call(SECOND.key, 'GET', 'customers')).json<Page>().pagination.total).toBe(1);
    expect((await call(SECOND.key, 'GET', 'orders')).json<Page>().pagination.total).toBe(1);
  });

  it('AC-3: a partner key reads the catalogue, and each catalogue write gets 403', async () => {
    const category = await call(OPERATOR, 'POST', 'categories', { name: 'Hot', slug: 'hot' });
    const categoryId = category.json<{ id: string }>().id;
    for (const path of ['products', 'categories', `products/${productId}`, `categories/${categoryId}`]) {
      expect((await call(FIRST.key, 'GET', path)).statusCode, path).toBe(200);
    }
    const writes: [Method, string, object?][] = [
      ['POST', 'products', { name: 'Mug', price: { amount: 1, currency: 'GBP' } }],
      ['PATCH', `products/${productId}`, { name: 'Mug' }],
      ['DELETE', `products/${productId}`],
      ['POST', 'categories', { name: 'Cold', slug: 'cold' }],
      ['PATCH', `categories/${categoryId}`, { name: 'Cold' }],
      ['DELETE', `categories/${categoryId}`],
    ];
    for (const [method, path, payload] of writes) {
      const reply = await call(FIRST.key, method, path, payload);
      expect(reply.statusCode, `${method} ${path}`).toBe(403);
      const template = `/api/v1/${path.replace(/\/.*/, '/{id}')}`;
      expect(checkAgainstContract(method, template, 403, reply.json()).valid, `${method} ${path}`).toBe(true);
    }
    expect((await call(OPERATOR, 'GET', 'products')).json<Page>().pagination.total).toBe(1);
    expect((await call(FIRST.key, 'POST', 'unknown', {})).statusCode).toBe(404);
  });

  it('REQ-2203 AC-2: two keys of one partner see the same records', async () => {
    expect((await call(SPARE_KEY, 'GET', 'orders')).body).toBe((await call(FIRST.key, 'GET', 'orders')).body);
  });
});
