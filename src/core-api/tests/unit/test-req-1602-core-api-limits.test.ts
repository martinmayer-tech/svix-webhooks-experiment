// REQ-1602: core-api limits requests per address and per key, and wrong keys per address (ADR-0045).
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../../src/app.js';

const KEY = 'right-key';
const OTHER_KEY = 'other-key';
const LIMITED = { error: { code: 'RATE_LIMITED', message: 'Too many requests.' } };

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function build(limits: AppOptions['limits']) {
  const app = await buildApp({ apiKeys: [KEY, OTHER_KEY], limits });
  apps.push(app);
  return (key: string | undefined, remoteAddress = '203.0.113.1', url = '/api/v1/products') =>
    app.inject({ url, remoteAddress, headers: key === undefined ? {} : { 'x-api-key': key } });
}

describe('test-req-1602-core-api-limits', () => {
  it('AC-1: the request over the limit gets 429 with a wait, and /health still answers', async () => {
    let now = 0;
    const get = await build({ requests: 5, now: () => now });
    for (let i = 0; i < 5; i += 1) expect((await get(KEY)).statusCode).toBe(200);
    now = 20_000;
    const refused = await get(KEY);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('40');
    expect(refused.json()).toEqual(LIMITED);
    expect((await get(undefined, '203.0.113.1', '/health')).statusCode).toBe(200);
    now = 60_000;
    expect((await get(KEY)).statusCode).toBe(200);
  });

  it('AC-1: public and unknown routes count against the address too', async () => {
    const get = await build({ requests: 2 });
    expect((await get(undefined, '203.0.113.1', '/openapi.yaml')).statusCode).toBe(200);
    expect((await get(undefined, '203.0.113.1', '/nope')).statusCode).toBe(404);
    expect((await get(undefined, '203.0.113.1', '/openapi.yaml')).statusCode).toBe(429);
    expect((await get(undefined, '203.0.113.1', '/nope')).statusCode).toBe(429);
  });

  it('AC-1: one key over several addresses meets its own limit, and another key does not', async () => {
    const get = await build({ requests: 3 });
    for (let i = 1; i <= 3; i += 1) expect((await get(KEY, `203.0.113.${i}`)).statusCode).toBe(200);
    expect((await get(KEY, '203.0.113.9')).statusCode).toBe(429);
    expect((await get(OTHER_KEY, '203.0.113.9')).statusCode).toBe(200);
  });

  it('AC-2: after 20 wrong keys the right key gets 429, and another address gets 200', async () => {
    const get = await build({});
    for (let i = 0; i < 20; i += 1) expect((await get(`guess${i}`)).statusCode).toBe(401);
    const refused = await get(KEY);
    expect(refused.statusCode).toBe(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect(refused.json()).toEqual(LIMITED);
    expect((await get('guess-again')).statusCode).toBe(429);
    // Routes that need no key stay open to the address.
    expect((await get(undefined, '203.0.113.1', '/openapi.yaml')).statusCode).toBe(200);
    expect((await get(KEY, '203.0.113.2')).statusCode).toBe(200);
  });

  // A web page on any site can make a browser send a request with no credential, so none may count (0000058 S-001).
  it('AC-2: requests with no key get 401 and never block the right key', async () => {
    const get = await build({});
    for (let i = 0; i < 40; i += 1) expect((await get(undefined)).statusCode).toBe(401);
    expect((await get(KEY)).statusCode).toBe(200);
  });
});
