import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  authHeaders,
  createCustomer,
  createOrder,
  createProduct,
  expectContract,
  type Order,
  type Product,
} from './support.js';

const ORDERS = '/api/v1/orders';
const ORDER = '/api/v1/orders/{id}';
const PRODUCTS = '/api/v1/products';

async function patchPrice(
  request: APIRequestContext,
  product: Product,
  amount: number,
): Promise<void> {
  const patched = await request.patch(`${PRODUCTS}/${product.id}`, {
    headers: authHeaders(),
    data: { price: { amount, currency: 'GBP' } },
  });
  expect(patched.status()).toBe(200);
  await expectContract('PATCH', '/api/v1/products/{id}', patched);
}

test.describe('req-004-orders-create-and-read: place an order with a price snapshot, then read it', () => {
  test('AC-1: an order keeps the price it was placed at after the product price changes', async ({
    request,
  }) => {
    const product = await createProduct(request, { price: { amount: 250, currency: 'GBP' } });
    const customer = await createCustomer(request);

    const order = await createOrder(request, customer.id, [{ productId: product.id, quantity: 3 }]);
    expect(order.status).toBe('pending');
    expect(order.lines).toHaveLength(1);
    expect(order.lines[0]).toMatchObject({
      productId: product.id,
      name: product.name,
      quantity: 3,
      unitPrice: { amount: 250, currency: 'GBP' },
      lineTotal: { amount: 750, currency: 'GBP' },
    });
    expect(order.total).toEqual({ amount: 750, currency: 'GBP' });

    await patchPrice(request, product, 300);

    const read = await request.get(`${ORDERS}/${order.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(200);
    const stored = (await expectContract('GET', ORDER, read)) as Order;
    expect(stored).toEqual(order);
    expect(stored.lines[0]?.unitPrice).toEqual({ amount: 250, currency: 'GBP' });
    expect(stored.lines[0]?.lineTotal).toEqual({ amount: 750, currency: 'GBP' });
    expect(stored.total).toEqual({ amount: 750, currency: 'GBP' });
  });

  test('AC-2: an order of 2 at 100 GBP and 1 at 250 GBP totals 450 GBP and is pending', async ({
    request,
  }) => {
    const cheap = await createProduct(request, { price: { amount: 100, currency: 'GBP' } });
    const dear = await createProduct(request, { price: { amount: 250, currency: 'GBP' } });
    const customer = await createCustomer(request);

    const order = await createOrder(request, customer.id, [
      { productId: cheap.id, quantity: 2 },
      { productId: dear.id, quantity: 1 },
    ]);
    expect(order.status).toBe('pending');
    expect(order.lines.map((line) => line.lineTotal.amount)).toEqual([200, 250]);
    expect(order.total).toEqual({ amount: 450, currency: 'GBP' });
  });

  test('AC-3: listing orders by customerId returns only the orders of that customer', async ({
    request,
  }) => {
    const product = await createProduct(request);
    const customerA = await createCustomer(request);
    const customerB = await createCustomer(request);
    const lines = [{ productId: product.id, quantity: 1 }];
    const ofA = [
      await createOrder(request, customerA.id, lines),
      await createOrder(request, customerA.id, lines),
    ];
    await createOrder(request, customerB.id, lines);

    const response = await request.get(`${ORDERS}?customerId=${customerA.id}&limit=100`, {
      headers: authHeaders(),
    });
    expect(response.status()).toBe(200);
    const page = (await expectContract('GET', ORDERS, response)) as {
      data: Order[];
      pagination: { total: number };
    };
    expect(page.pagination.total).toBe(2);
    expect(page.data.map((order) => order.id).sort()).toEqual(ofA.map((o) => o.id).sort());
    for (const order of page.data) {
      expect(order.customerId).toBe(customerA.id);
    }
  });
});
