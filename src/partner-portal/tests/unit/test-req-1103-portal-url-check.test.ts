import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';

interface ErrorBody {
  error: { code: string; details?: { field: string; message: string }[] };
}

let svix: FakeSvix;
let app: FastifyInstance;
let partner: { id: string; token: string };

async function start(allowHttp: boolean): Promise<void> {
  svix = createFakeSvix();
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp, allowPrivateHosts: allowHttp, logStream: quietLogStream() });
  const res = await app.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    payload: { name: 'Acme' },
  });
  partner = res.json() as { id: string; token: string };
}

afterEach(async () => {
  await app.close();
});

function register(url: unknown) {
  return app.inject({
    method: 'POST',
    url: '/v1/endpoints',
    headers: { authorization: `Bearer ${partner.token}` },
    payload: { url, auth: { type: 'none' } },
  });
}

async function expectUrlRefused(url: string): Promise<void> {
  const res = await register(url);
  expect(res.statusCode).toBe(400);
  const body = res.json() as ErrorBody;
  expect(body.error.code).toBe('VALIDATION_ERROR');
  expect(body.error.details?.map((d) => d.field)).toContain('url');
  expect(svix.endpointCount(partner.id)).toBe(0);
}

describe('req-1103-portal-url-check: unsafe URL text', () => {
  const PROBE_URLS = [
    ' https://hooks.example/in',
    'https://hooks.example/i\tn',
    'https:hooks.example/in',
    'https:\\\\hooks.example\\in',
    'https://@hooks.example/in',
  ];

  it.each(PROBE_URLS)('AC-1: refuses %j with no Svix call', async (url) => {
    await start(false);
    await expectUrlRefused(url);
  });

  const MORE_REFUSED = [
    'https://hooks.example/in ',
    'https://hooks.example/a b',
    'https://hooks.example/in\n',
    'https://hooks.example/\u0000',
    'https://hooks.example/\u007f',
    'https://user@hooks.example/in',
    'https://hooks.example\\in',
    'https:/hooks.example/in',
    'HTTPS:hooks.example/in',
  ];

  it.each(MORE_REFUSED)('refuses %j', async (url) => {
    await start(false);
    await expectUrlRefused(url);
  });

  it('accepts an @ after the host', async () => {
    await start(false);
    const res = await register('https://hooks.example/in?to=a@b');
    expect(res.statusCode).toBe(201);
  });

  it('accepts an upper-case scheme', async () => {
    await start(false);
    const res = await register('HTTPS://hooks.example/in');
    expect(res.statusCode).toBe(201);
    expect((res.json() as { url: string }).url).toBe('https://hooks.example/in');
  });
});

describe('req-1103-portal-url-check: normalised form', () => {
  it('AC-2: stores, returns, and sends url.href', async () => {
    await start(false);
    const res = await register('https://Hooks.Example.COM');
    expect(res.statusCode).toBe(201);
    const body = res.json() as { id: string; url: string };
    expect(body.url).toBe('https://hooks.example.com/');
    const stored = await svix.listEndpoints(partner.id);
    expect(stored.map((e) => e.url)).toEqual(['https://hooks.example.com/']);
    const got = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${body.id}`,
      headers: { authorization: `Bearer ${partner.token}` },
    });
    expect(got.statusCode).toBe(200);
    expect((got.json() as { url: string }).url).toBe('https://hooks.example.com/');
  });
});

describe('req-1103-portal-url-check: control characters and the http switch', () => {
  it('AC-3: accepts loopback http and refuses a U+0007 in the path', async () => {
    await start(true);
    const ok = await register('http://127.0.0.1:3810/webhooks');
    expect(ok.statusCode).toBe(201);
    expect((ok.json() as { url: string }).url).toBe('http://127.0.0.1:3810/webhooks');
    const res = await register('http://127.0.0.1:3810/web\u0007hooks');
    expect(res.statusCode).toBe(400);
    expect((res.json() as ErrorBody).error.details?.map((d) => d.field)).toContain('url');
    expect(svix.endpointCount(partner.id)).toBe(1);
  });

  it('refuses http without the switch', async () => {
    await start(false);
    await expectUrlRefused('http://127.0.0.1:3810/webhooks');
  });
});

describe('req-1103-portal-url-check: the stored URL length', () => {
  const base = 'https://hooks.example.com/';

  it('refuses a URL whose parsed form passes 2048 characters, though the raw text fits', async () => {
    await start(false);
    const raw = `${base}${'é'.repeat(400)}`;
    expect(raw.length).toBeLessThanOrEqual(2048);
    expect(new URL(raw).href.length).toBeGreaterThan(2048);
    await expectUrlRefused(raw);
  });

  it('accepts a URL whose parsed form holds exactly 2048 characters', async () => {
    await start(false);
    const raw = `${base}${'a'.repeat(2048 - base.length)}`;
    const res = await register(raw);
    expect(res.statusCode).toBe(201);
    expect((res.json() as { url: string }).url).toHaveLength(2048);
  });
});
