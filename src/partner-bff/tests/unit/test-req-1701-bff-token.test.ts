// REQ-1701: each /v1 route needs the sign-in token, and wrong tokens count against the address (ADR-0046).
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN } from './support.js';

const ORIGIN = 'https://site.test';
const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const ENV = {
  RECEIVER_URL: 'https://receiver.test:3300',
  RECEIVER_READ_TOKEN: READ_TOKEN,
  BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
  BFF_ALLOWED_ORIGIN: ORIGIN,
};
const ROUTES = ['/v1/webhooks', '/v1/webhooks/msg_1', '/v1/summary'];
const REFUSED = { error: { code: 'UNAUTHORIZED', message: 'The sign-in token is missing or wrong.' } };

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** A BFF whose receiver call always fails, so a request that passes the token check gets 502. */
function start(limits: AppOptions['limits'] = {}, logger: AppOptions['logger'] = false) {
  const calls: string[] = [];
  const bff = buildApp({
    settings: loadSettings(ENV),
    logger,
    limits,
    fetch: async (input) => {
      calls.push(String(input));
      return new Response('{}', { status: 500 });
    },
  });
  app = bff;
  const get = (url: string, authorization?: string, remoteAddress = '203.0.113.1') =>
    bff.inject({ url, remoteAddress, headers: { origin: ORIGIN, ...(authorization === undefined ? {} : { authorization }) } });
  return { bff, calls, get };
}

describe('test-req-1701-bff-token', () => {
  it.each(ROUTES)('AC-1: %s refuses a missing or wrong token with no receiver call, and takes the right one', async (url) => {
    const { calls, get } = start();
    const wrong = [
      undefined,
      '',
      'Bearer',
      `Bearer ${SIGN_IN_TOKEN}x`,
      `Bearer ${SIGN_IN_TOKEN.slice(0, -1)}`,
      `Bearer ${READ_TOKEN}`,
      `Bearer ${SIGN_IN_TOKEN} extra`,
      `Basic ${SIGN_IN_TOKEN}`,
      SIGN_IN_TOKEN,
    ];
    for (const authorization of wrong) {
      const reply = await get(url, authorization);
      expect(reply.statusCode, String(authorization)).toBe(401);
      expect(reply.json()).toEqual(REFUSED);
      expect(reply.headers).toMatchObject({
        'www-authenticate': 'Bearer',
        'x-content-type-options': 'nosniff',
        'access-control-allow-origin': ORIGIN,
      });
    }
    expect(calls).toEqual([]);
    expect((await get(url, `Bearer ${SIGN_IN_TOKEN}`)).statusCode).toBe(502);
    expect((await get(url, `bearer ${SIGN_IN_TOKEN}`)).statusCode).toBe(502);
    expect(calls).toHaveLength(2);
  });

  it('AC-1: HEAD needs the token too, and the public routes and unknown routes do not', async () => {
    const { bff, get } = start();
    expect((await bff.inject({ method: 'HEAD', url: '/v1/webhooks' })).statusCode).toBe(401);
    expect((await get('/health')).statusCode).toBe(200);
    expect((await get('/openapi.yaml')).statusCode).toBe(200);
    expect((await get('/v1/unknown')).statusCode).toBe(404);
  });

  it('AC-1: no log line holds a right or wrong token', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const { get } = start({}, { level: 'trace', stream });
    await get('/v1/summary', 'Bearer wrong-token-sentinel');
    await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`);
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.join('')).not.toContain(SIGN_IN_TOKEN);
    expect(lines.join('')).not.toContain('wrong-token-sentinel');
  });

  it('AC-2: past the failure limit an address gets 429 even with the right token, until the window ends', async () => {
    let now = 0;
    const { calls, get } = start({ failures: 3, now: () => now });
    for (let i = 0; i < 3; i += 1) expect((await get('/v1/summary', `Bearer wrong-${i}`)).statusCode).toBe(401);
    const refused = await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`);
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toEqual({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } });
    expect(refused.headers).toMatchObject({ 'retry-after': '60', 'access-control-expose-headers': 'Retry-After' });
    expect(calls).toEqual([]);
    expect((await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`, '203.0.113.2')).statusCode).toBe(502);
    expect((await get('/openapi.yaml')).statusCode).toBe(200);
    now = 60_000;
    expect((await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`)).statusCode).toBe(502);
  });

  // A web page on any site can make a browser send a request with no credential, so none may count (0000058 S-001).
  it('AC-2: requests with no token get 401 and never block the right one', async () => {
    const { get } = start({});
    for (let i = 0; i < 40; i += 1) expect((await get('/v1/summary')).statusCode).toBe(401);
    expect((await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`)).statusCode).toBe(502);
  });

  it('AC-3: a preflight still passes over the request limit, so the page can read the 429', async () => {
    const { bff, get } = start({ requests: 2 });
    for (let i = 0; i < 3; i += 1) await get('/openapi.yaml');
    const headers = { origin: ORIGIN, 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' };
    const reply = await bff.inject({ method: 'OPTIONS', url: '/v1/summary', remoteAddress: '203.0.113.1', headers });
    expect(reply.statusCode).toBe(204);
    const refused = await get('/v1/summary', `Bearer ${SIGN_IN_TOKEN}`);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['access-control-expose-headers']).toBe('Retry-After');
  });

  it('AC-3: a preflight gets a permission only from the allowed origin and for a /v1 path', async () => {
    const { bff, calls } = start();
    const preflight = (url: string, origin: string) =>
      bff.inject({
        method: 'OPTIONS',
        url,
        headers: { origin, 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' },
      });
    for (const url of [...ROUTES, '/v1/webhooks?limit=20']) {
      const reply = await preflight(url, ORIGIN);
      expect(reply.statusCode).toBe(204);
      expect(reply.body).toBe('');
      expect(reply.headers).toMatchObject({
        'access-control-allow-origin': ORIGIN,
        'access-control-allow-methods': 'GET',
        'access-control-allow-headers': 'Authorization',
        'access-control-max-age': '600',
        vary: 'Origin',
      });
    }
    for (const [url, origin] of [['/v1/summary', 'https://other.test'], ['/health', ORIGIN], ['/v1', ORIGIN]] as const) {
      const reply = await preflight(url, origin);
      expect(reply.statusCode, `${url} from ${origin}`).toBe(404);
      expect(reply.headers['access-control-allow-headers']).toBeUndefined();
    }
    expect((await bff.inject({ method: 'OPTIONS', url: '/v1/summary', headers: { origin: ORIGIN } })).statusCode).toBe(404);
    expect(calls).toEqual([]);
  });
});
