// REQ-1503 (BFF part): an unknown route gets 404 before the body parser runs, with the CORS and
// nosniff headers that every 404 carries (ADR-0043).

import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const ORIGIN = 'https://site.test';
const NOT_FOUND = '{"error":{"code":"NOT_FOUND","message":"The route does not exist."}}';
const JSON_TYPE = { 'content-type': 'application/json' };

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function newBff(): FastifyInstance {
  const app = signedIn(buildApp({
    settings: loadSettings({
      RECEIVER_URL: 'https://receiver.test:3300',
      RECEIVER_READ_TOKEN: 'bff-read-token-test-value-0123456789', BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
      BFF_ALLOWED_ORIGIN: ORIGIN,
    }),
    logger: false,
    fetch: async () => new Response('{}', { status: 500 }),
  }));
  openApps.push(app);
  return app;
}

describe('REQ-1503 AC-2: the BFF answers an unknown route with 404 for any body', () => {
  it.each([
    ['a broken JSON body', 'POST', '/nope', JSON_TYPE, '{bad'],
    ['an empty JSON body', 'DELETE', '/nope', JSON_TYPE, undefined],
    ['a 2 MB body', 'POST', '/v1/nope', JSON_TYPE, `"${'a'.repeat(2e6)}"`],
    ['an XML body', 'POST', '/v1/nope', { 'content-type': 'text/xml' }, '<a/>'],
    ['a broken body on a GET-only path', 'POST', '/v1/webhooks', JSON_TYPE, '{bad'],
    ['no body', 'GET', '/nope', {}, undefined],
  ] as const)('%s', async (_label, method, url, headers, payload) => {
    const reply = await newBff().inject({
      method,
      url,
      headers: { ...headers, origin: ORIGIN },
      ...(payload === undefined ? {} : { payload }),
    });

    expect(reply.statusCode).toBe(404);
    expect(reply.body).toBe(NOT_FOUND);
    expect(reply.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(reply.headers['vary']).toBe('Origin');
  });

  it('sends no allowed origin to another site', async () => {
    const reply = await newBff().inject({
      method: 'POST',
      url: '/nope',
      headers: { ...JSON_TYPE, origin: 'https://other.test' },
      payload: '{bad',
    });

    expect(reply.statusCode).toBe(404);
    expect(reply.headers['vary']).toBe('Origin');
    expect(reply.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('REQ-1503 AC-3: a known BFF route keeps its reply', () => {
  it('answers a GET with 200', async () => {
    const reply = await newBff().inject({ method: 'GET', url: '/health' });

    expect(reply.statusCode).toBe(200);
    expect(reply.body).toBe('{"status":"ok"}');
  });
});
