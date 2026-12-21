import { expect, test } from '@playwright/test';
import {
  authHeaders,
  createCategory,
  createCustomer,
  createOrder,
  createProduct,
  expectContract,
  newProductBody,
  type ErrorBody,
  type Order,
} from './support.js';

const PRODUCTS = '/api/v1/products';
const ORDERS = '/api/v1/orders';
const MAX_SAFE = 9007199254740991;

test.describe('req-1101-core-api-request-edges: fit odd input to the contract', () => {
  test('AC-1: an uppercase order id finds the order, and uppercase reference ids create an order', async ({
    request,
  }) => {
    const customer = await createCustomer(request);
    const product = await createProduct(request);
    const order = await createOrder(request, customer.id, [{ productId: product.id, quantity: 1 }]);

    const got = await request.get(`${ORDERS}/${order.id.toUpperCase()}`, { headers: authHeaders() });
    expect(got.status()).toBe(200);
    const body = (await expectContract('GET', `${ORDERS}/{id}`, got)) as Order;
    expect(body.id).toBe(order.id);

    const created = await request.post(ORDERS, {
      headers: authHeaders(),
      data: {
        customerId: customer.id.toUpperCase(),
        lines: [{ productId: product.id.toUpperCase(), quantity: 1 }],
      },
    });
    expect(created.status()).toBe(201);
    const second = (await expectContract('POST', ORDERS, created)) as Order;
    expect(second.customerId).toBe(customer.id);
    expect(second.lines[0]?.productId).toBe(product.id);
  });

  test('AC-2: an amount or offset above the safe limit returns 400, and the limit itself returns 201', async ({
    request,
  }) => {
    const big = await request.post(PRODUCTS, {
      headers: { ...authHeaders(), 'content-type': 'application/json' },
      data: `{"name":"big","price":{"amount":9007199254740992,"currency":"GBP"}}`,
    });
    expect(big.status()).toBe(400);
    const bigError = (await expectContract('POST', PRODUCTS, big)) as ErrorBody;
    expect(bigError.error.code).toBe('VALIDATION_ERROR');
    expect(bigError.error.details?.map((detail) => detail.field)).toContain('price.amount');

    const offset = await request.get(`${PRODUCTS}?offset=1e21`, { headers: authHeaders() });
    expect(offset.status()).toBe(400);
    const offsetError = (await expectContract('GET', PRODUCTS, offset)) as ErrorBody;
    expect(offsetError.error.code).toBe('VALIDATION_ERROR');
    expect(offsetError.error.details?.map((detail) => detail.field)).toContain('offset');

    const product = await createProduct(request, { price: { amount: MAX_SAFE, currency: 'GBP' } });
    expect(product.price.amount).toBe(MAX_SAFE);
  });

  test('AC-3: a JSON DELETE with no body returns 204, and an unreadable POST returns 400', async ({
    request,
  }) => {
    const category = await createCategory(request);
    const product = await createProduct(request);
    const customer = await createCustomer(request);
    for (const url of [
      `/api/v1/categories/${category.id}`,
      `${PRODUCTS}/${product.id}`,
      `/api/v1/customers/${customer.id}`,
    ]) {
      const response = await request.delete(url, {
        headers: { ...authHeaders(), 'content-type': 'application/json' },
      });
      expect(response.status(), url).toBe(204);
    }

    const noType = await request.post(PRODUCTS, {
      headers: authHeaders(),
      data: Buffer.from(JSON.stringify(newProductBody())),
    });
    expect(noType.status()).toBe(400);
    expect(((await expectContract('POST', PRODUCTS, noType)) as ErrorBody).error.code).toBe(
      'VALIDATION_ERROR',
    );

    const tooBig = await request.post(PRODUCTS, {
      headers: { ...authHeaders(), 'content-type': 'application/json' },
      data: JSON.stringify({ ...newProductBody(), description: 'x'.repeat(2 * 1024 * 1024) }),
    });
    expect(tooBig.status()).toBe(400);
    expect(((await expectContract('POST', PRODUCTS, tooBig)) as ErrorBody).error.code).toBe(
      'VALIDATION_ERROR',
    );
  });
});
