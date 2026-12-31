import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { toErrorResponse } from '../../src/errors.js';
import { lowercaseIds } from '../../src/ids.js';

const MAX_SAFE = 9007199254740991;

describe('req-1101-core-api-request-edges: fit odd input to the contract', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  async function post(url: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    const response = await app.inject({ method: 'POST', url, headers, payload });
    expect(response.statusCode, response.body).toBe(201);
    return response.json();
  }

  const newCategory = () => post('/api/v1/categories', { name: 'Tools', slug: `tools-${randomUUID()}` });
  const newCustomer = () => post('/api/v1/customers', { partnerId: 'app_2test', name: 'Ada', email: `ada-${randomUUID()}@example.com` });
  const newProduct = (extra: Record<string, unknown> = {}) =>
    post('/api/v1/products', { name: `item-${randomUUID()}`, price: { amount: 100, currency: 'GBP' }, ...extra });

  describe('lowercaseIds', () => {
    it('lowercases the path id, the body id fields, and the query id filters', () => {
      const request = {
        params: { id: 'ABC' },
        body: { categoryId: 'CAT', customerId: 'CUS', lines: [{ productId: 'PRO', quantity: 1 }], name: 'Keep' },
        query: { categoryId: 'QCAT', customerId: 'QCUS', limit: 5 },
      };
      lowercaseIds(request);
      expect(request).toEqual({
        params: { id: 'abc' },
        body: { categoryId: 'cat', customerId: 'cus', lines: [{ productId: 'pro', quantity: 1 }], name: 'Keep' },
        query: { categoryId: 'qcat', customerId: 'qcus', limit: 5 },
      });
    });

    it('leaves a missing or non-object part alone', () => {
      const request = { params: undefined, body: 'text', query: null };
      expect(() => lowercaseIds(request)).not.toThrow();
      expect(request).toEqual({ params: undefined, body: 'text', query: null });
    });
  });

  it('AC-1: an uppercase order id finds the order, and uppercase reference ids create an order', async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const order = await post('/api/v1/orders', {
      customerId: String(customer['id']).toUpperCase(),
      lines: [{ productId: String(product['id']).toUpperCase(), quantity: 1 }],
    });
    expect(order['customerId']).toBe(customer['id']);
    expect((order['lines'] as { productId: string }[])[0]?.productId).toBe(product['id']);

    const got = await app.inject({
      method: 'GET',
      url: `/api/v1/orders/${String(order['id']).toUpperCase()}`,
      headers,
    });
    expect(got.statusCode).toBe(200);
    expect(got.json().id).toBe(order['id']);
  });

  it('AC-1: an uppercase categoryId links a product and filters the product list', async () => {
    const category = await newCategory();
    const upper = String(category['id']).toUpperCase();
    const product = await newProduct({ categoryId: upper });
    expect(product['categoryId']).toBe(category['id']);

    const list = await app.inject({ method: 'GET', url: `/api/v1/products?categoryId=${upper}`, headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().pagination.total).toBe(1);
  });

  it('AC-1: an uppercase customerId filters the order list', async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await post('/api/v1/orders', { customerId: customer['id'], lines: [{ productId: product['id'], quantity: 1 }] });
    const upper = String(customer['id']).toUpperCase();
    const list = await app.inject({ method: 'GET', url: `/api/v1/orders?customerId=${upper}`, headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().pagination.total).toBe(1);
  });

  it('AC-1: an id that breaks format uuid still returns 400 VALIDATION_ERROR', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/orders/NOT-A-UUID', headers });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('AC-2: a price amount above the safe limit returns 400 with a price.amount detail', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers: { ...headers, 'content-type': 'application/json' },
      payload: `{"name":"big","price":{"amount":9007199254740992,"currency":"GBP"}}`,
    });
    expect(response.statusCode).toBe(400);
    const { error } = response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details.map((d: { field: string }) => d.field)).toContain('price.amount');
  });

  it('AC-2: a price amount at the safe limit returns 201', async () => {
    const product = await newProduct({ price: { amount: MAX_SAFE, currency: 'GBP' } });
    expect((product['price'] as { amount: number }).amount).toBe(MAX_SAFE);
  });

  it('AC-2: an offset above the safe limit returns 400 with an offset detail', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/products?offset=1e21', headers });
    expect(response.statusCode).toBe(400);
    const { error } = response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details.map((d: { field: string }) => d.field)).toContain('offset');
  });

  it('AC-3: a DELETE with a JSON content type and no body returns 204 for a category, product, and customer', async () => {
    const category = await newCategory();
    const product = await newProduct();
    const customer = await newCustomer();
    for (const url of [
      `/api/v1/categories/${String(category['id'])}`,
      `/api/v1/products/${String(product['id'])}`,
      `/api/v1/customers/${String(customer['id'])}`,
    ]) {
      const response = await app.inject({
        method: 'DELETE',
        url,
        headers: { ...headers, 'content-type': 'application/json' },
      });
      expect(response.statusCode, `${url} ${response.body}`).toBe(204);
    }
  });

  it('AC-3: a POST with a JSON content type and an empty body still returns 400 VALIDATION_ERROR', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers: { ...headers, 'content-type': 'application/json' },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('AC-3: a POST with no content type returns 400 VALIDATION_ERROR, not 415', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: Buffer.from('{"name":"x","price":{"amount":1,"currency":"GBP"}}'),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toEqual({ code: 'VALIDATION_ERROR', message: 'The request cannot be read.' });
  });

  it('AC-3: a 2 MB JSON body returns 400 VALIDATION_ERROR, not 413', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers: { ...headers, 'content-type': 'application/json' },
      payload: JSON.stringify({ name: 'x'.repeat(2 * 1024 * 1024), price: { amount: 1, currency: 'GBP' } }),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toEqual({ code: 'VALIDATION_ERROR', message: 'The request cannot be read.' });
  });

  it('maps a 413 or 415 error to 400 VALIDATION_ERROR and keeps BAD_REQUEST for other 4xx', () => {
    for (const statusCode of [413, 415]) {
      expect(toErrorResponse({ statusCode })).toEqual({
        statusCode: 400,
        body: { error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' } },
      });
    }
    expect(toErrorResponse({ statusCode: 405 }).body.error.code).toBe('BAD_REQUEST');
  });

  it('a path with a broken percent code returns 400 VALIDATION_ERROR in the envelope', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/categories/%E0%A4%A', headers });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' } });
  });

  it('a path id over the router length cap returns 400 VALIDATION_ERROR, not 414', async () => {
    const response = await app.inject({ method: 'GET', url: `/api/v1/categories/${'a'.repeat(101)}`, headers });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' } });
  });
});
