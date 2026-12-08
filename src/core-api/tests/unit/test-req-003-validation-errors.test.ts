import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { ProductStore } from '../../src/store.js';

describe('req-003-validation-errors: reject a bad request with one error envelope', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance | undefined;

  beforeEach(() => {
    app = undefined;
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: a product posted with no name returns 400 VALIDATION_ERROR with a name detail', async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { price: { amount: 500, currency: 'GBP' } },
    });
    expect(res.statusCode).toBe(400);
    const { error } = res.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(typeof error.message).toBe('string');
    expect(error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name', message: expect.any(String) }),
      ]),
    );
  });

  it('AC-2: getting /api/v1/products/not-a-uuid returns 400 VALIDATION_ERROR', async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/products/not-a-uuid',
      headers,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a body whose types need coercion', async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 123, price: { amount: '5', currency: 'GBP' } },
    });
    expect(res.statusCode).toBe(400);
    const { error } = res.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'price.amount' }),
      ]),
    );
  });

  it('AC-3: a throwing store returns 500 INTERNAL_ERROR with no stack trace or internal detail', async () => {
    const secret = `db-password-${randomUUID()}`;
    const faultyStore: ProductStore = {
      create: () => {
        throw new Error(secret);
      },
      get: () => {
        throw new Error(secret);
      },
      list: () => {
        throw new Error(secret);
      },
      update: () => {
        throw new Error(secret);
      },
      delete: () => {
        throw new Error(secret);
      },
    };
    app = await buildApp({ apiKeys: [apiKey], store: faultyStore });
    const res = await app.inject({ method: 'GET', url: '/api/v1/products', headers });
    expect(res.statusCode).toBe(500);
    const body = res.json();
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(Object.keys(body)).toEqual(['error']);
    expect(res.body).not.toContain(secret);
    expect(res.body).not.toMatch(/\bat .+\(.+:\d+:\d+\)/);
    expect(res.body).not.toContain('stack');
  });
});
