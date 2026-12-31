import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-003-customers-crud: create, read, update, list, and delete customers', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  const ann = { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com', phone: '+447700900123' };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: a customer with no orders is created, read, patched, deleted, and then 404 on a later get', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: ann,
    });
    expect(created.statusCode).toBe(201);
    const customer = created.json();
    expect(customer.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(Number.isNaN(Date.parse(customer.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(customer.updatedAt))).toBe(false);
    expect(customer).toMatchObject(ann);

    const read = await app.inject({
      method: 'GET',
      url: `/api/v1/customers/${customer.id}`,
      headers,
    });
    expect(read.statusCode).toBe(200);
    expect(read.json()).toEqual(customer);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/customers/${customer.id}`,
      headers,
      payload: { name: 'Ann Smith' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({
      id: customer.id,
      name: 'Ann Smith',
      email: ann.email,
    });

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/customers/${customer.id}`,
      headers,
    });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');

    const gone = await app.inject({
      method: 'GET',
      url: `/api/v1/customers/${customer.id}`,
      headers,
    });
    expect(gone.statusCode).toBe(404);
    expect(gone.json().error.code).toBe('NOT_FOUND');
  });

  it('AC-2: a second customer whose email differs only by case is refused with 409 CONFLICT', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann', email: 'ann@example.com' },
    });
    expect(first.statusCode).toBe(201);

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Ann Again', email: 'ANN@example.com' },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe('CONFLICT');
  });

  it('AC-3: a customer with email not-an-email is refused with 400 VALIDATION_ERROR and a detail for email', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { partnerId: 'app_2test', name: 'Bad Email', email: 'not-an-email' },
    });
    expect(response.statusCode).toBe(400);
    const error = response.json().error;
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'email' })]),
    );
  });
});
