import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-004-orders-create-and-read: place an order with a price snapshot, then read and list orders', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  async function createProduct(name: string, amount: number, currency = 'GBP'): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name, price: { amount, currency } },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  async function createCustomer(email: string): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: email, email },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  async function placeOrder(
    customerId: string,
    lines: { productId: string; quantity: number }[],
  ): Promise<{ statusCode: number; body: Record<string, unknown> }> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId, lines },
    });
    return { statusCode: response.statusCode, body: response.json() };
  }

  it('AC-1: an order keeps the unitPrice and lineTotal snapshot after the product price changes', async () => {
    const customerId = await createCustomer('snap@example.com');
    const productId = await createProduct('Espresso beans', 250);

    const placed = await placeOrder(customerId, [{ productId, quantity: 3 }]);
    expect(placed.statusCode).toBe(201);
    const order = placed.body as {
      id: string;
      lines: { productId: string; unitPrice: { amount: number }; lineTotal: { amount: number } }[];
      total: { amount: number };
    };
    expect(order.lines[0]).toMatchObject({
      productId,
      unitPrice: { amount: 250, currency: 'GBP' },
      lineTotal: { amount: 750, currency: 'GBP' },
    });
    expect(order.total.amount).toBe(750);

    const repriced = await app.inject({
      method: 'PATCH',
      url: `/api/v1/products/${productId}`,
      headers,
      payload: { price: { amount: 300, currency: 'GBP' } },
    });
    expect(repriced.statusCode).toBe(200);

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/orders/${order.id}`,
      headers,
    });
    expect(fetched.statusCode).toBe(200);
    const stored = fetched.json();
    expect(stored.lines[0].unitPrice.amount).toBe(250);
    expect(stored.lines[0].lineTotal.amount).toBe(750);
    expect(stored.total.amount).toBe(750);
  });

  it('AC-2: ordering 2 of a 100 GBP product and 1 of a 250 GBP product gives total 450 GBP and status pending', async () => {
    const customerId = await createCustomer('total@example.com');
    const cheap = await createProduct('Trowel', 100);
    const pricey = await createProduct('Kettle', 250);

    const placed = await placeOrder(customerId, [
      { productId: cheap, quantity: 2 },
      { productId: pricey, quantity: 1 },
    ]);
    expect(placed.statusCode).toBe(201);
    expect(placed.body).toMatchObject({
      status: 'pending',
      total: { amount: 450, currency: 'GBP' },
      customerId,
    });
    expect(placed.body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(Number.isNaN(Date.parse(placed.body.createdAt as string))).toBe(false);
    expect(Number.isNaN(Date.parse(placed.body.updatedAt as string))).toBe(false);
  });

  it('AC-3: listing orders with customerId A returns the 2 orders of customer A and total 2', async () => {
    const customerA = await createCustomer('a@example.com');
    const customerB = await createCustomer('b@example.com');
    const productId = await createProduct('Trowel', 100);

    await placeOrder(customerA, [{ productId, quantity: 1 }]);
    await placeOrder(customerA, [{ productId, quantity: 2 }]);
    await placeOrder(customerB, [{ productId, quantity: 1 }]);

    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/orders?customerId=${customerA}`,
      headers,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(2);
    expect(body.data.every((order: { customerId: string }) => order.customerId === customerA)).toBe(
      true,
    );
    expect(body.pagination.total).toBe(2);
  });
});
