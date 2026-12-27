// REQ-1204 (portal part): router errors reach the portal error envelope through Fastify's
// `frameworkErrors` option (ADR-0032). A bad URL gets 400, a path part over the limit gets 404.

import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const LONG_ID = `ep_${'a'.repeat(150)}`;

interface Started {
  app: FastifyInstance;
  lines: Record<string, unknown>[];
}

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function startPortal(): Started {
  const lines: Record<string, unknown>[] = [];
  const logStream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const line of chunk.toString('utf8').split('\n').filter((text) => text !== '')) {
        lines.push(JSON.parse(line) as Record<string, unknown>);
      }
      done();
    },
  });
  const app = buildApp({ svix: createFakeSvix(), operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream });
  openApps.push(app);
  return { app, lines };
}

function expectEnvelope(
  reply: { statusCode: number; headers: Record<string, unknown>; body: string },
  status: number,
  code: string,
  message: string,
): void {
  expect(reply.statusCode).toBe(status);
  expect(reply.headers['content-type']).toMatch(/^application\/json/);
  expect(reply.headers['x-content-type-options']).toBe('nosniff');
  expect(JSON.parse(reply.body)).toEqual({ error: { code, message } });
}

function errorLines(lines: Record<string, unknown>[]): Record<string, unknown>[] {
  return lines.filter((line) => (line.level as number) >= 50);
}

describe('req-1204-framework-error-envelopes: AC-1 a bad URL gets 400 in the portal envelope', () => {
  it.each(['/%E0%A4%A', '/v1/endpoints/%E0%A4%A'])('answers %s with 400 VALIDATION_ERROR', async (url) => {
    const portal = startPortal();
    const reply = await portal.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${OPERATOR_TOKEN}` } });
    expectEnvelope(reply, 400, 'VALIDATION_ERROR', 'The request cannot be read.');
    expect(reply.body).not.toContain('%E0%A4%A');
    expect(errorLines(portal.lines)).toEqual([]);
    expect(JSON.stringify(portal.lines)).not.toContain('%E0%A4%A');
  });
});

describe('req-1204-framework-error-envelopes: AC-2 a long path part gets 404, never 414', () => {
  it.each([`/v1/endpoints/${LONG_ID}`, `/v1/endpoints/${LONG_ID}/secret`])(
    'answers a 153-letter endpoint id with 404 NOT_FOUND',
    async (url) => {
      const portal = startPortal();
      const reply = await portal.app.inject({ method: 'GET', url });
      expectEnvelope(reply, 404, 'NOT_FOUND', 'The route does not exist.');
      expect(reply.body).not.toContain(LONG_ID);
      expect(errorLines(portal.lines)).toEqual([]);
      expect(JSON.stringify(portal.lines)).not.toContain(LONG_ID);
    },
  );

  it('answers a long partner id on the token route with 404 NOT_FOUND', async () => {
    const portal = startPortal();
    const longPartner = `app_${'a'.repeat(150)}`;
    const reply = await portal.app.inject({
      method: 'POST',
      url: `/v1/partners/${longPartner}/token`,
      headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    });
    expectEnvelope(reply, 404, 'NOT_FOUND', 'The route does not exist.');
    expect(reply.body).not.toContain(longPartner);
  });
});

describe('req-1204-framework-error-envelopes: the existing hooks and headers still apply', () => {
  it('keeps the partner check on an endpoint id within the limit', async () => {
    const portal = startPortal();
    const reply = await portal.app.inject({ method: 'GET', url: '/v1/endpoints/ep_abc' });
    expect(reply.statusCode).toBe(401);
    expect(reply.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('answers an unknown route in the not-found envelope with nosniff', async () => {
    const portal = startPortal();
    const reply = await portal.app.inject({ method: 'GET', url: '/no-such-route' });
    expectEnvelope(reply, 404, 'NOT_FOUND', 'The route does not exist.');
  });

  it('keeps the page security headers on the page', async () => {
    const portal = startPortal();
    const reply = await portal.app.inject({ method: 'GET', url: '/' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-security-policy']).toBe("default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('req-1204-framework-error-envelopes: S-006 every portal reply carries nosniff', () => {
  it.each([
    ['an ordinary 404', 'GET', '/no-such-route', true, undefined, 404],
    ['a 400 for a bad name', 'POST', '/v1/partners', true, { name: '' }, 400],
    ['a 401 with no token', 'GET', '/v1/partners', false, undefined, 401],
    ['a 200 from /health', 'GET', '/health', false, undefined, 200],
  ] as const)('sets nosniff on %s', async (_name, method, url, auth, payload, status) => {
    const portal = startPortal();
    const headers = auth ? { authorization: `Bearer ${OPERATOR_TOKEN}` } : {};
    const reply = await portal.app.inject({ method, url, headers, ...(payload === undefined ? {} : { payload }) });
    expect(reply.statusCode).toBe(status);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });

  it('keeps the page headers on the portal page', async () => {
    const reply = await startPortal().app.inject({ method: 'GET', url: '/' });
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['content-security-policy']).toBe("default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });
});
