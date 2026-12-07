import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { parse } from 'yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, routeList } from '../../src/app.js';
import { contractOperations, loadContract } from '../../src/contract.js';
import { checkAgainstContract } from './contract-validator.js';

describe('req-005-contract-parity: serve the contract and keep the routes in step with it', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildApp({ apiKeys: [apiKey] });
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: GET /openapi.yaml with no key returns 200 YAML that parses as OpenAPI 3.1 with the products paths', async () => {
    const res = await app.inject({ method: 'GET', url: '/openapi.yaml' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/yaml/);
    const doc = parse(res.body) as { openapi: string; paths: Record<string, unknown> };
    expect(doc.openapi).toMatch(/^3\.1\./);
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining(['/api/v1/products', '/api/v1/products/{id}']),
    );
  });

  it('AC-2: the contract operations and the registered routes are the same method and path pairs', () => {
    const asKeys = (pairs: { method: string; path: string }[]): string[] =>
      pairs.map((p) => `${p.method.toUpperCase()} ${p.path}`).sort();

    const fromContract = asKeys(contractOperations(loadContract()));
    const fromRoutes = asKeys(routeList(app));
    expect(fromContract.length).toBeGreaterThan(0);
    expect(fromRoutes).toEqual(fromContract);
  });

  it('AC-3: every response body validates against the contract schema for its status code', async () => {
    const checks: { method: string; path: string; status: number; body: unknown }[] = [];
    const record = (
      method: string,
      path: string,
      res: { statusCode: number; body: string },
    ): void => {
      checks.push({
        method,
        path,
        status: res.statusCode,
        body: res.body === '' ? undefined : JSON.parse(res.body),
      });
    };

    record('GET', '/health', await app.inject({ method: 'GET', url: '/health' }));
    record(
      'GET',
      '/api/v1/products',
      await app.inject({ method: 'GET', url: '/api/v1/products' }),
    ); // 401
    record(
      'GET',
      '/api/v1/products',
      await app.inject({ method: 'GET', url: '/api/v1/products', headers }),
    ); // 200 empty
    record(
      'POST',
      '/api/v1/products',
      await app.inject({ method: 'POST', url: '/api/v1/products', headers, payload: {} }),
    ); // 400

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Tea', sku: 'TEA-1', price: { amount: 450, currency: 'GBP' } },
    });
    record('POST', '/api/v1/products', created); // 201
    const id = created.json().id as string;

    record(
      'GET',
      '/api/v1/products',
      await app.inject({ method: 'GET', url: '/api/v1/products', headers }),
    ); // 200 with one item
    record(
      'GET',
      '/api/v1/products/{id}',
      await app.inject({ method: 'GET', url: `/api/v1/products/${id}`, headers }),
    ); // 200
    record(
      'GET',
      '/api/v1/products/{id}',
      await app.inject({ method: 'GET', url: '/api/v1/products/not-a-uuid', headers }),
    ); // 400
    record(
      'PATCH',
      '/api/v1/products/{id}',
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/products/${id}`,
        headers,
        payload: { name: 'Green tea' },
      }),
    ); // 200
    record(
      'DELETE',
      '/api/v1/products/{id}',
      await app.inject({ method: 'DELETE', url: `/api/v1/products/${id}`, headers }),
    ); // 204
    record(
      'GET',
      '/api/v1/products/{id}',
      await app.inject({ method: 'GET', url: `/api/v1/products/${id}`, headers }),
    ); // 404

    expect(checks.map((c) => c.status)).toEqual([200, 401, 200, 400, 201, 200, 200, 400, 200, 204, 404]);
    for (const c of checks) {
      const result = checkAgainstContract(c.method, c.path, c.status, c.body);
      expect(result, `${c.method} ${c.path} ${c.status}`).toEqual({ valid: true, errors: [] });
    }
  });
});
