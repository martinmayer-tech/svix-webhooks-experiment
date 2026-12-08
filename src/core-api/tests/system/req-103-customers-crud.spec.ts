import { expect, test } from '@playwright/test';
import {
  authHeaders,
  createCustomer,
  expectContract,
  newCustomerBody,
  type Customer,
  type ErrorBody,
} from './support.js';

const CUSTOMERS = '/api/v1/customers';
const CUSTOMER = '/api/v1/customers/{id}';

test.describe('req-003-customers-crud: create, read, update, list, and delete customers', () => {
  test('AC-1: create, read, patch, and delete a customer, then a get returns 404', async ({
    request,
  }) => {
    const body = { ...newCustomerBody('lifecycle'), phone: '+447700900123' };

    const created = await request.post(CUSTOMERS, { headers: authHeaders(), data: body });
    expect(created.status()).toBe(201);
    const customer = (await expectContract('POST', CUSTOMERS, created)) as Customer;
    expect(customer).toMatchObject(body);
    expect(customer.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

    const read = await request.get(`${CUSTOMERS}/${customer.id}`, { headers: authHeaders() });
    expect(read.status()).toBe(200);
    expect(await expectContract('GET', CUSTOMER, read)).toEqual(customer);

    const name = `renamed ${customer.id}`;
    const patched = await request.patch(`${CUSTOMERS}/${customer.id}`, {
      headers: authHeaders(),
      data: { name },
    });
    expect(patched.status()).toBe(200);
    const updated = (await expectContract('PATCH', CUSTOMER, patched)) as Customer;
    expect(updated.name).toBe(name);
    expect(updated.email).toBe(customer.email);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(customer.updatedAt));

    const deleted = await request.delete(`${CUSTOMERS}/${customer.id}`, {
      headers: authHeaders(),
    });
    expect(deleted.status()).toBe(204);
    expect(await deleted.text()).toBe('');

    const gone = await request.get(`${CUSTOMERS}/${customer.id}`, { headers: authHeaders() });
    expect(gone.status()).toBe(404);
    const error = (await expectContract('GET', CUSTOMER, gone)) as ErrorBody;
    expect(error.error.code).toBe('NOT_FOUND');
  });

  test('AC-2: a second customer whose email differs only in case returns 409 CONFLICT', async ({
    request,
  }) => {
    const first = await createCustomer(request);

    const duplicate = await request.post(CUSTOMERS, {
      headers: authHeaders(),
      data: { ...newCustomerBody('other'), email: first.email.toUpperCase() },
    });
    expect(duplicate.status()).toBe(409);
    const error = (await expectContract('POST', CUSTOMERS, duplicate)) as ErrorBody;
    expect(error.error.code).toBe('CONFLICT');
  });

  test('AC-3: a customer with a malformed email returns 400 VALIDATION_ERROR with a detail for email', async ({
    request,
  }) => {
    const response = await request.post(CUSTOMERS, {
      headers: authHeaders(),
      data: { ...newCustomerBody('bad-email'), email: 'not-an-email' },
    });
    expect(response.status()).toBe(400);
    const error = (await expectContract('POST', CUSTOMERS, response)) as ErrorBody;
    expect(error.error.code).toBe('VALIDATION_ERROR');
    expect(error.error.details?.map((detail) => detail.field)).toContain('email');
  });
});
