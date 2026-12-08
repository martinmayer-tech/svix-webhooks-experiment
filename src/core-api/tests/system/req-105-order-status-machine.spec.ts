import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  authHeaders,
  createCustomer,
  createOrder,
  createProduct,
  expectContract,
  type ErrorBody,
  type Order,
} from './support.js';

const ORDER = '/api/v1/orders/{id}';
const ORDER_STATUS = '/api/v1/orders/{id}/status';
const ORDERS = '/api/v1/orders';

type Status = Order['status'];

async function placeOrder(request: APIRequestContext): Promise<Order> {
  const product = await createProduct(request);
  const customer = await createCustomer(request);
  return createOrder(request, customer.id, [{ productId: product.id, quantity: 1 }]);
}

/** Ask the API to move an order to a status. Returns the raw response. */
async function move(request: APIRequestContext, order: Order, status: Status) {
  return request.patch(`${ORDERS}/${order.id}/status`, {
    headers: authHeaders(),
    data: { status },
  });
}

async function read(request: APIRequestContext, order: Order): Promise<Order> {
  const response = await request.get(`${ORDERS}/${order.id}`, { headers: authHeaders() });
  expect(response.status()).toBe(200);
  return (await expectContract('GET', ORDER, response)) as Order;
}

test.describe('req-005-order-status-machine: move an order through its statuses by a fixed table', () => {
  test('AC-1: a pending order moves to paid, shipped, and delivered, each with a new updatedAt', async ({
    request,
  }) => {
    let order = await placeOrder(request);
    expect(order.status).toBe('pending');

    for (const next of ['paid', 'shipped', 'delivered'] as const) {
      const response = await move(request, order, next);
      expect(response.status(), `move to ${next}`).toBe(200);
      const updated = (await expectContract('PATCH', ORDER_STATUS, response)) as Order;
      expect(updated.id).toBe(order.id);
      expect(updated.status).toBe(next);
      expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(order.updatedAt));
      order = updated;
    }

    expect((await read(request, order)).status).toBe('delivered');
  });

  test('AC-2: a shipped order cannot move to cancelled and stays shipped', async ({ request }) => {
    const order = await placeOrder(request);
    expect((await move(request, order, 'paid')).status()).toBe(200);
    const shipped = await move(request, order, 'shipped');
    expect(shipped.status()).toBe(200);
    const shippedOrder = (await expectContract('PATCH', ORDER_STATUS, shipped)) as Order;

    const refused = await move(request, shippedOrder, 'cancelled');
    expect(refused.status()).toBe(409);
    const error = (await expectContract('PATCH', ORDER_STATUS, refused)) as ErrorBody;
    expect(error.error.code).toBe('INVALID_STATUS_TRANSITION');
    expect(error.error.message).toContain('shipped');
    expect(error.error.message).toContain('cancelled');

    expect((await read(request, shippedOrder)).status).toBe('shipped');
  });

  test('AC-3: a cancelled order cannot move to paid', async ({ request }) => {
    const order = await placeOrder(request);
    const cancelled = await move(request, order, 'cancelled');
    expect(cancelled.status()).toBe(200);
    const cancelledOrder = (await expectContract('PATCH', ORDER_STATUS, cancelled)) as Order;

    const refused = await move(request, cancelledOrder, 'paid');
    expect(refused.status()).toBe(409);
    const error = (await expectContract('PATCH', ORDER_STATUS, refused)) as ErrorBody;
    expect(error.error.code).toBe('INVALID_STATUS_TRANSITION');

    expect((await read(request, cancelledOrder)).status).toBe('cancelled');
  });
});
