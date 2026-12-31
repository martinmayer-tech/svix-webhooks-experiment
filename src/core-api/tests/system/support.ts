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
  partnerId: string;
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
  partnerId: string;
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
    partnerId: 'app_2systemtest',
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

/** One `PutEvents` entry as the fake EventBridge recorded it. */
export interface FakeEntry {
  EventId: string;
  Source: string;
  DetailType: string;
  Detail: string;
  EventBusName: string;
  /** Milliseconds since the Unix epoch, taken in the fake process. */
  receivedAt: number;
}

/** The parsed `Detail` of an entry. `data` differs by event type. */
export interface FakeDetail {
  id: string;
  type: string;
  occurredAt: string;
  data: Record<string, unknown>;
}

/** The fake EventBridge base URL that playwright.config.ts set for this run. */
export function fakeBusUrl(): string {
  const url = process.env['FAKE_EVENTBRIDGE_URL'];
  if (!url) {
    throw new Error('FAKE_EVENTBRIDGE_URL is not set. Run the tests through playwright.config.ts.');
  }
  return url;
}

/** The bus name that playwright.config.ts gave core-api. */
export function testBusName(): string {
  const name = process.env['EVENT_BUS_NAME_UNDER_TEST'];
  if (!name) {
    throw new Error('EVENT_BUS_NAME_UNDER_TEST is not set. Run the tests through playwright.config.ts.');
  }
  return name;
}

/** Every entry the fake holds, in arrival order. */
export async function fakeEvents(request: APIRequestContext): Promise<FakeEntry[]> {
  const response = await request.get(`${fakeBusUrl()}/_events`);
  expect(response.status()).toBe(200);
  return (await response.json()) as FakeEntry[];
}

/** Empty the fake's record of entries. */
export async function clearFakeEvents(request: APIRequestContext): Promise<void> {
  const response = await request.delete(`${fakeBusUrl()}/_events`);
  expect(response.status()).toBe(204);
}

/** Make the next `count` `PutEvents` calls to the fake fail with HTTP 500. */
export async function failNextCalls(request: APIRequestContext, count: number): Promise<void> {
  const response = await request.post(`${fakeBusUrl()}/_fail?count=${count}`);
  expect(response.status()).toBe(200);
}

export function parseDetail(entry: FakeEntry): FakeDetail {
  return JSON.parse(entry.Detail) as FakeDetail;
}

/**
 * The id of the resource an event is about. A status change carries the order under `data.order`.
 * The other events carry the id at `data.id`.
 */
export function resourceId(detail: FakeDetail): string | undefined {
  const order = detail.data['order'] as { id?: unknown } | undefined;
  const id = order?.id ?? detail.data['id'];
  return typeof id === 'string' ? id : undefined;
}

/**
 * Calls `read` until `done` accepts its value or `timeoutMs` passes, and returns the last value.
 * The caller asserts on the value, so a timeout fails with a useful message.
 */
export async function pollUntil<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  timeoutMs: number,
  intervalMs = 25,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let value = await read();
  while (!done(value) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    value = await read();
  }
  return value;
}

/** The 95th percentile of `samples` by the nearest-rank method. */
export function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1] ?? Number.POSITIVE_INFINITY;
}
