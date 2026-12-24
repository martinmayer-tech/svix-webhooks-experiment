import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { pageNumberIssue } from '../../src/page-numbers.js';

describe('req-1201-core-api-page-numbers: page numbers are decimal digits only', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    for (let n = 1; n <= 3; n += 1) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/categories',
        headers,
        payload: { name: `Category ${n}`, slug: `category-${n}` },
      });
      expect(response.statusCode, response.body).toBe(201);
    }
  });

  afterEach(async () => {
    await app?.close();
  });

  async function expectFieldError(url: string, field: string): Promise<void> {
    const response = await app.inject({ method: 'GET', url, headers });
    expect(response.statusCode, `${url.slice(0, 60)} ${response.body}`).toBe(400);
    const { error } = response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('The request breaks the contract.');
    expect(error.details).toHaveLength(1);
    expect(error.details[0].field).toBe(field);
  }

  it('AC-1: a non-decimal limit gets 400 with a limit detail', async () => {
    for (const value of ['Infinity', '1e400', '0x10', '1e1', '1'.repeat(400)]) {
      await expectFieldError(`/api/v1/categories?limit=${value}`, 'limit');
    }
  });

  it('AC-1: other refused limit forms get 400 on every list route', async () => {
    const forms = ['-Infinity', 'NaN', '0b11', '1.5', '%2B5', '-5', '%205', '5%20', ''];
    for (const path of ['/api/v1/products', '/api/v1/categories', '/api/v1/customers', '/api/v1/orders']) {
      for (const value of forms) {
        await expectFieldError(`${path}?limit=${value}`, 'limit');
      }
    }
  });

  it('AC-2: a non-decimal offset gets 400 with an offset detail', async () => {
    for (const value of ['Infinity', '-Infinity', '0b11']) {
      await expectFieldError(`/api/v1/products?offset=${value}`, 'offset');
    }
  });

  it('AC-2: each value of a repeated key is checked', async () => {
    await expectFieldError('/api/v1/categories?offset=1&offset=Infinity', 'offset');
    const response = await app.inject({ method: 'GET', url: '/api/v1/categories?limit=1&limit=2', headers });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.details.map((d: { field: string }) => d.field)).toEqual(['limit']);
  });

  it('AC-3: plain digits with leading zeros still page', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/categories?limit=002&offset=1', headers });
    expect(response.statusCode, response.body).toBe(200);
    const { pagination } = response.json();
    expect(pagination).toEqual({ total: 3, limit: 2, offset: 1, previous: 0 });
    for (const value of Object.values(pagination)) {
      expect(value).not.toBeNull();
    }
  });

  it('AC-3: the contract bounds still apply to plain digits', async () => {
    for (const url of ['/api/v1/categories?limit=0', '/api/v1/categories?limit=101']) {
      await expectFieldError(url, 'limit');
    }
    await expectFieldError('/api/v1/categories?offset=9007199254740992', 'offset');
    const response = await app.inject({ method: 'GET', url: '/api/v1/categories?offset=9007199254740991', headers });
    expect(response.statusCode, response.body).toBe(200);
  });

  it('S-003: HEAD on every list route gets 400 for a refused page number', async () => {
    for (const path of ['/api/v1/products', '/api/v1/categories', '/api/v1/customers', '/api/v1/orders']) {
      for (const query of ['limit=Infinity', 'limit=1e1', 'offset=Infinity', 'limit=0x10']) {
        const response = await app.inject({ method: 'HEAD', url: `${path}?${query}`, headers });
        expect(response.statusCode, `HEAD ${path}?${query}`).toBe(400);
        expect(response.body).toBe('');
      }
    }
  });

  it('S-003: HEAD builds no list past the cap', async () => {
    const head = await app.inject({ method: 'HEAD', url: '/api/v1/categories?limit=Infinity', headers });
    expect(head.statusCode).toBe(400);
    const capped = await app.inject({ method: 'HEAD', url: '/api/v1/categories?limit=101', headers });
    expect(capped.statusCode).toBe(400);
    const get = await app.inject({ method: 'GET', url: '/api/v1/categories?limit=002', headers });
    const ok = await app.inject({ method: 'HEAD', url: '/api/v1/categories?limit=002', headers });
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toBe('');
    expect(Number(ok.headers['content-length'])).toBe(Buffer.byteLength(get.body));
  });

  describe('pageNumberIssue', () => {
    it('passes decimal digits with a safe value and an absent field', () => {
      expect(pageNumberIssue({ limit: '005', offset: '0' })).toBeUndefined();
      expect(pageNumberIssue({})).toBeUndefined();
      expect(pageNumberIssue(undefined)).toBeUndefined();
      expect(pageNumberIssue({ limit: ['1', '2'] })).toBeUndefined();
    });

    it('names the first field that breaks the rule', () => {
      expect(pageNumberIssue({ limit: '1e1' })?.instancePath).toBe('/limit');
      expect(pageNumberIssue({ limit: '5', offset: ['1', 'x'] })?.instancePath).toBe('/offset');
      expect(pageNumberIssue({ offset: '9007199254740992' })?.instancePath).toBe('/offset');
    });
  });
});
