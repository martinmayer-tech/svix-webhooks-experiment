import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { checkAgainstContract } from '../unit/contract-validator.js';

export interface Product {
  id: string;
  name: string;
  description?: string;
  sku?: string;
  price: { amount: number; currency: string };
  categoryId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductPage {
  data: Product[];
  pagination: { total: number; limit: number; offset: number; next?: number; previous?: number };
}

/** The API key that playwright.config.ts made for this run. */
export function testKey(): string {
  const key = process.env['CORE_API_TEST_KEY'];
  if (!key) {
    throw new Error('CORE_API_TEST_KEY is not set. Run the tests through playwright.config.ts.');
  }
  return key;
}

export function authHeaders(): Record<string, string> {
  return { 'x-api-key': testKey() };
}

/** A valid create body with a name no other test uses. */
export function newProductBody(label = 'item'): Record<string, unknown> {
  return {
    name: `${label}-${randomUUID()}`,
    description: 'A system test product.',
    sku: `SYS-${randomUUID().slice(0, 8).toUpperCase()}`,
    price: { amount: 1999, currency: 'GBP' },
  };
}

/** Assert that a JSON response body matches the contract schema for its status code. */
export async function expectContract(
  method: string,
  pathTemplate: string,
  response: APIResponse,
): Promise<unknown> {
  const text = await response.text();
  const body: unknown = text === '' ? undefined : JSON.parse(text);
  const check = checkAgainstContract(method, pathTemplate, response.status(), body);
  expect(check.errors, `${method} ${pathTemplate} ${response.status()} body`).toEqual([]);
  expect(check.valid).toBe(true);
  return body;
}

/** Create a product through the API and return it. */
export async function createProduct(
  request: APIRequestContext,
  overrides: Record<string, unknown> = {},
): Promise<Product> {
  const response = await request.post('/api/v1/products', {
    headers: authHeaders(),
    data: { ...newProductBody(), ...overrides },
  });
  expect(response.status()).toBe(201);
  return (await expectContract('POST', '/api/v1/products', response)) as Product;
}

export interface Money {
  amount: number;
  currency: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderLine {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
}

export interface Order {
  id: string;
  customerId: string;
  status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
  lines: OrderLine[];
  total: Money;
  createdAt: string;
  updatedAt: string;
}

export interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

/** A valid category body whose slug no other test uses. Slugs are lowercase, so no uppercase. */
export function newCategoryBody(label = 'category'): Record<string, unknown> {
  return {
    name: `${label} ${randomUUID()}`,
    slug: `${label}-${randomUUID()}`,
    description: 'A system test category.',
  };
}

/** A valid customer body whose email no other test uses. */
export function newCustomerBody(label = 'customer'): Record<string, unknown> {
  return {
    name: `${label} ${randomUUID()}`,
    email: `${label}-${randomUUID()}@example.com`,
  };
}

/** Create a category through the API and return it. */
export async function createCategory(
  request: APIRequestContext,
  overrides: Record<string, unknown> = {},
): Promise<Category> {
  const response = await request.post('/api/v1/categories', {
    headers: authHeaders(),
    data: { ...newCategoryBody(), ...overrides },
  });
  expect(response.status()).toBe(201);
  return (await expectContract('POST', '/api/v1/categories', response)) as Category;
}

/** Create a customer through the API and return it. */
export async function createCustomer(
  request: APIRequestContext,
  overrides: Record<string, unknown> = {},
): Promise<Customer> {
  const response = await request.post('/api/v1/customers', {
    headers: authHeaders(),
    data: { ...newCustomerBody(), ...overrides },
  });
  expect(response.status()).toBe(201);
  return (await expectContract('POST', '/api/v1/customers', response)) as Customer;
}

/** Place an order through the API, expect 201, and return the order. */
export async function createOrder(
  request: APIRequestContext,
  customerId: string,
  lines: { productId: string; quantity: number }[],
): Promise<Order> {
  const response = await request.post('/api/v1/orders', {
    headers: authHeaders(),
    data: { customerId, lines },
  });
  expect(response.status()).toBe(201);
  return (await expectContract('POST', '/api/v1/orders', response)) as Order;
}
