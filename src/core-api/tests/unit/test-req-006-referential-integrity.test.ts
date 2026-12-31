import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-006-referential-integrity: refuse missing references and deletes that orphan data', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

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

  async function createCategory(slug: string): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: slug, slug },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  async function createProduct(
    name: string,
    currency: string,
    categoryId?: string,
  ): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: {
        name,
        price: { amount: 100, currency },
        ...(categoryId ? { categoryId } : {}),
      },
    });
    expect(response.statusCode).toBe(201);
    return response.json().id;
  }

  it('AC-1: an order with a line for a product that does not exist is refused with 422 REFERENCE_NOT_FOUND and the order list stays empty', async () => {
    const customerId = await createCustomer('ann@example.com');
    const missingProductId = randomUUID();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId, lines: [{ productId: missingProductId, quantity: 1 }] },
    });
    expect(response.statusCode).toBe(422);
    const error = response.json().error;
    expect(error.code).toBe('REFERENCE_NOT_FOUND');
    expect(error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: expect.stringContaining('productId') }),
      ]),
    );

    const orders = await app.inject({ method: 'GET', url: '/api/v1/orders', headers });
    expect(orders.statusCode).toBe(200);
    expect(orders.json().data).toEqual([]);
    expect(orders.json().pagination.total).toBe(0);
  });

  it('AC-2: an order with a GBP line and a EUR line is refused with 422 CURRENCY_MISMATCH', async () => {
    const customerId = await createCustomer('ann@example.com');
    const gbpProductId = await createProduct('Trowel', 'GBP');
    const eurProductId = await createProduct('Rake', 'EUR');

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: {
        customerId,
        lines: [
          { productId: gbpProductId, quantity: 1 },
          { productId: eurProductId, quantity: 1 },
        ],
      },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('CURRENCY_MISMATCH');
  });

  it('AC-3: deleting a category with a product and a customer with an order returns 409 CONFLICT for both, and both records stay', async () => {
    const categoryId = await createCategory('garden');
    const productId = await createProduct('Trowel', 'GBP', categoryId);
    const customerId = await createCustomer('ann@example.com');
    const placed = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: { customerId, lines: [{ productId, quantity: 1 }] },
    });
    expect(placed.statusCode).toBe(201);

    const deleteCategory = await app.inject({
      method: 'DELETE',
      url: `/api/v1/categories/${categoryId}`,
      headers,
    });
    expect(deleteCategory.statusCode).toBe(409);
    expect(deleteCategory.json().error.code).toBe('CONFLICT');

    const deleteCustomer = await app.inject({
      method: 'DELETE',
      url: `/api/v1/customers/${customerId}`,
      headers,
    });
    expect(deleteCustomer.statusCode).toBe(409);
    expect(deleteCustomer.json().error.code).toBe('CONFLICT');

    const category = await app.inject({
      method: 'GET',
      url: `/api/v1/categories/${categoryId}`,
      headers,
    });
    expect(category.statusCode).toBe(200);

    const customer = await app.inject({
      method: 'GET',
      url: `/api/v1/customers/${customerId}`,
      headers,
    });
    expect(customer.statusCode).toBe(200);
  });
});
