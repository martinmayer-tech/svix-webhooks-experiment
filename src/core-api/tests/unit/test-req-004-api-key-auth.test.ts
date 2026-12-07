import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('req-004-api-key-auth: reject calls without a valid API key', () => {
  const apiKey = randomUUID();
  let app: FastifyInstance | undefined;

  beforeEach(() => {
    app = undefined;
  });

  afterEach(async () => {
    await app?.close();
  });

  it('AC-1: a missing key and a wrong key both return 401 UNAUTHORIZED', async () => {
    app = await buildApp({ apiKeys: [apiKey] });

    const missing = await app.inject({ method: 'GET', url: '/api/v1/products' });
    expect(missing.statusCode).toBe(401);
    expect(missing.json().error.code).toBe('UNAUTHORIZED');

    const wrong = await app.inject({
      method: 'GET',
      url: '/api/v1/products',
      headers: { 'x-api-key': randomUUID() },
    });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json().error.code).toBe('UNAUTHORIZED');

    const valid = await app.inject({
      method: 'GET',
      url: '/api/v1/products',
      headers: { 'x-api-key': apiKey },
    });
    expect(valid.statusCode).toBe(200);
  });

  it('rejects a percent-encoded /api/v1/ path with no key', async () => {
    app = await buildApp({ apiKeys: [apiKey] });

    for (const url of ['/%61pi/v1/products', '/api/v1/%70roducts']) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode, url).toBe(401);
      expect(res.json().error.code, url).toBe('UNAUTHORIZED');
    }
  });

  it('AC-2: GET /health with no key returns 200 with status ok', async () => {
    app = await buildApp({ apiKeys: [apiKey] });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('AC-3: start-up with no configured key fails with a message that names CORE_API_KEYS', async () => {
    await expect(buildApp({ apiKeys: [] })).rejects.toThrow(/CORE_API_KEYS/);
  });
});
