import { expect, test } from '@playwright/test';
import {
  authHeaders,
  createCategory,
  createCustomer,
  createOrder,
  createProduct,
  expectContract,
} from './support.js';

test.describe('req-007-contract-and-auth-coverage: GET bodies match the contract schema', () => {
  test('AC-3: a category, a customer, and an order read back pass their contract schemas', async ({
    request,
  }) => {
    const category = await createCategory(request);
    const product = await createProduct(request, { categoryId: category.id });
    const customer = await createCustomer(request);
    const order = await createOrder(request, customer.id, [{ productId: product.id, quantity: 2 }]);

    const categoryRead = await request.get(`/api/v1/categories/${category.id}`, {
      headers: authHeaders(),
    });
    expect(categoryRead.status()).toBe(200);
    expect(await expectContract('GET', '/api/v1/categories/{id}', categoryRead)).toEqual(
      category,
    );

    const customerRead = await request.get(`/api/v1/customers/${customer.id}`, {
      headers: authHeaders(),
    });
    expect(customerRead.status()).toBe(200);
    expect(await expectContract('GET', '/api/v1/customers/{id}', customerRead)).toEqual(
      customer,
    );

    const orderRead = await request.get(`/api/v1/orders/${order.id}`, { headers: authHeaders() });
    expect(orderRead.status()).toBe(200);
    expect(await expectContract('GET', '/api/v1/orders/{id}', orderRead)).toEqual(
      order,
    );
  });
});
