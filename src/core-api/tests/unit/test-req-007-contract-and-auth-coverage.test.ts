import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, routeList } from '../../src/app.js';
import { contractOperations, loadContract } from '../../src/contract.js';
import { checkAgainstContract } from './contract-validator.js';

describe('req-007-contract-and-auth-coverage: every new route is in the contract and needs an API key', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  const keyOf = (operation: { method: string; path: string }) =>
    `${operation.method} ${operation.path}`;

  it('AC-1: the registered routes match the contract operations, with 19 operations under /api/v1', () => {
    const operations = contractOperations(loadContract()).filter((operation) =>
      operation.path.startsWith('/api/v1'),
    );
    expect(operations).toHaveLength(19);

    const routes = routeList(app).filter((route) => route.path.startsWith('/api/v1'));
    expect(routes.map(keyOf).sort()).toEqual(operations.map(keyOf).sort());
  });

  it('AC-2: every /api/v1 operation called without an API key returns 401 UNAUTHORIZED', async () => {
    const operations = contractOperations(loadContract()).filter((operation) =>
      operation.path.startsWith('/api/v1'),
    );
    expect(operations).toHaveLength(19);

    for (const operation of operations) {
      const url = operation.path.replace('{id}', randomUUID());
      const response = await app.inject({
        method: operation.method,
        url,
      });
      expect(response.statusCode, keyOf(operation)).toBe(401);
      expect(response.json().error.code, keyOf(operation)).toBe('UNAUTHORIZED');
    }
  });

  it('AC-3: a category, a customer, and an order read back with a valid key pass the contract schema', async () => {
    const category = await app.inject({
      method: 'POST',
      url: '/api/v1/categories',
      headers,
      payload: { name: 'Garden', slug: 'garden' },
    });
    expect(category.statusCode).toBe(201);
    const categoryRead = await app.inject({
      method: 'GET',
      url: `/api/v1/categories/${category.json().id}`,
      headers,
    });
    expect(categoryRead.statusCode).toBe(200);
    const categoryCheck = checkAgainstContract(
      'GET',
      '/api/v1/categories/{id}',
      200,
      categoryRead.json(),
    );
    expect(categoryCheck.errors).toEqual([]);
    expect(categoryCheck.valid).toBe(true);

    const customer = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    expect(customer.statusCode).toBe(201);
    const customerRead = await app.inject({
      method: 'GET',
      url: `/api/v1/customers/${customer.json().id}`,
      headers,
    });
    expect(customerRead.statusCode).toBe(200);
    const customerCheck = checkAgainstContract(
      'GET',
      '/api/v1/customers/{id}',
      200,
      customerRead.json(),
    );
    expect(customerCheck.errors).toEqual([]);
    expect(customerCheck.valid).toBe(true);

    const product = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    expect(product.statusCode).toBe(201);
    const order = await app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers,
      payload: {
        customerId: customer.json().id,
        lines: [{ productId: product.json().id, quantity: 1 }],
      },
    });
    expect(order.statusCode).toBe(201);
    const orderRead = await app.inject({
      method: 'GET',
      url: `/api/v1/orders/${order.json().id}`,
      headers,
    });
    expect(orderRead.statusCode).toBe(200);
    const orderCheck = checkAgainstContract('GET', '/api/v1/orders/{id}', 200, orderRead.json());
    expect(orderCheck.errors).toEqual([]);
    expect(orderCheck.valid).toBe(true);
  });
});
