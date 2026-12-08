import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  authHeaders,
  createCategory,
  createCustomer,
  createOrder,
  createProduct,
  expectContract,
  type ErrorBody,
} from './support.js';

const ORDERS = '/api/v1/orders';
const CATEGORY = '/api/v1/categories/{id}';
const CUSTOMER = '/api/v1/customers/{id}';
const CATEGORIES = '/api/v1/categories';
const CUSTOMERS = '/api/v1/customers';

async function ordersFor(request: APIRequestContext, customerId: string): Promise<number> {
  const response = await request.get(`${ORDERS}?customerId=${customerId}&limit=1`, {
    headers: authHeaders(),
  });
  expect(response.status()).toBe(200);
  const page = (await expectContract('GET', ORDERS, response)) as {
    pagination: { total: number };
  };
  return page.pagination.total;
}

test.describe('req-006-referential-integrity: refuse a missing reference and an orphaning delete', () => {
  test('AC-1: an order line for a missing product returns 422 REFERENCE_NOT_FOUND and no order is stored', async ({
    request,
  }) => {
    const customer = await createCustomer(request);
    const missingProductId = randomUUID();

    const response = await request.post(ORDERS, {
      headers: authHeaders(),
      data: { customerId: customer.id, lines: [{ productId: missingProductId, quantity: 1 }] },
    });
    expect(response.status()).toBe(422);
    const error = (await expectContract('POST', ORDERS, response)) as ErrorBody;
    expect(error.error.code).toBe('REFERENCE_NOT_FOUND');
    expect(error.error.details?.map((detail) => detail.field)).toContain('lines.0.productId');

    expect(await ordersFor(request, customer.id)).toBe(0);
  });

  test('AC-2: lines in GBP and EUR return 422 CURRENCY_MISMATCH and no order is stored', async ({
    request,
  }) => {
    const gbp = await createProduct(request, { price: { amount: 1000, currency: 'GBP' } });
    const eur = await createProduct(request, { price: { amount: 1000, currency: 'EUR' } });
    const customer = await createCustomer(request);

    const response = await request.post(ORDERS, {
      headers: authHeaders(),
      data: {
        customerId: customer.id,
        lines: [
          { productId: gbp.id, quantity: 1 },
          { productId: eur.id, quantity: 1 },
        ],
      },
    });
    expect(response.status()).toBe(422);
    const error = (await expectContract('POST', ORDERS, response)) as ErrorBody;
    expect(error.error.code).toBe('CURRENCY_MISMATCH');

    expect(await ordersFor(request, customer.id)).toBe(0);
  });

  test('AC-3: deleting a category with a product, then a customer with an order, returns 409 CONFLICT for both and keeps both', async ({
    request,
  }) => {
    const category = await createCategory(request);
    const product = await createProduct(request, { categoryId: category.id });
    const customer = await createCustomer(request);
    const order = await createOrder(request, customer.id, [{ productId: product.id, quantity: 1 }]);
    expect(order.customerId).toBe(customer.id);

    const deletedCategory = await request.delete(`${CATEGORIES}/${category.id}`, {
      headers: authHeaders(),
    });
    expect(deletedCategory.status()).toBe(409);
    const categoryError = (await expectContract('DELETE', CATEGORY, deletedCategory)) as ErrorBody;
    expect(categoryError.error.code).toBe('CONFLICT');

    const deletedCustomer = await request.delete(`${CUSTOMERS}/${customer.id}`, {
      headers: authHeaders(),
    });
    expect(deletedCustomer.status()).toBe(409);
    const customerError = (await expectContract('DELETE', CUSTOMER, deletedCustomer)) as ErrorBody;
    expect(customerError.error.code).toBe('CONFLICT');

    const categoryRead = await request.get(`${CATEGORIES}/${category.id}`, {
      headers: authHeaders(),
    });
    expect(categoryRead.status()).toBe(200);
    await expectContract('GET', CATEGORY, categoryRead);

    const customerRead = await request.get(`${CUSTOMERS}/${customer.id}`, {
      headers: authHeaders(),
    });
    expect(customerRead.status()).toBe(200);
    await expectContract('GET', CUSTOMER, customerRead);

    expect(await ordersFor(request, customer.id)).toBe(1);
  });
});
