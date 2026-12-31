import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-005-order-status-machine: move an order through its statuses by a fixed table', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;
  let customerId: string;
  let productId: string;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    const customer = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    customerId = customer.json().id;
    const product = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    productId = product.json().id;
  });

  afterEach(async () => {
    await app?.close();
  });

  async function placeOrder(): Promise<{ id: string; status: string; updatedAt: string }> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId, lines: [{ productId, quantity: 1 }] },
    });
    expect(response.statusCode).toBe(201);
    return response.json();
  }

  function moveTo(orderId: string, status: string) {
    return app.inject({
      method: 'PATCH',
      url: `/api/v1/orders/${orderId}/status`,
      headers,
      payload: { status },
    });
  }

  it('AC-1: a pending order moves to paid, shipped, and delivered, each returning 200 with the new status', async () => {
    const order = await placeOrder();
    expect(order.status).toBe('pending');

    let previousUpdatedAt = order.updatedAt;
    for (const status of ['paid', 'shipped', 'delivered']) {
      const response = await moveTo(order.id, status);
      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body).toMatchObject({ id: order.id, status });
      expect(Date.parse(body.updatedAt)).toBeGreaterThanOrEqual(Date.parse(previousUpdatedAt));
      previousUpdatedAt = body.updatedAt;
    }
  });

  it('AC-2: a shipped order moved to cancelled is refused with 409 INVALID_STATUS_TRANSITION and stays shipped', async () => {
    const order = await placeOrder();
    expect((await moveTo(order.id, 'paid')).statusCode).toBe(200);
    expect((await moveTo(order.id, 'shipped')).statusCode).toBe(200);

    const refused = await moveTo(order.id, 'cancelled');
    expect(refused.statusCode).toBe(409);
    const error = refused.json().error;
    expect(error.code).toBe('INVALID_STATUS_TRANSITION');
    expect(error.message).toContain('shipped');
    expect(error.message).toContain('cancelled');

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/orders/${order.id}`,
      headers,
    });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().status).toBe('shipped');
  });

  it('AC-3: a cancelled order moved to paid is refused with 409 INVALID_STATUS_TRANSITION', async () => {
    const order = await placeOrder();
    expect((await moveTo(order.id, 'cancelled')).statusCode).toBe(200);

    const refused = await moveTo(order.id, 'paid');
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe('INVALID_STATUS_TRANSITION');
  });
});
