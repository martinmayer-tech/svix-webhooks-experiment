// REQ-1204 (BFF part): router errors reach the BFF error envelope through Fastify's
// `frameworkErrors` option (ADR-0032). A bad URL gets 400, a path part over the limit gets 404.

import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const RECEIVER_URL = 'https://receiver.test:3300';
const ORIGIN = 'https://site.test';
const LONG_ID = 'b'.repeat(1100);

interface Started {
  app: FastifyInstance;
  lines: Record<string, unknown>[];
  calls: number;
}

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function startBff(env: Record<string, string> = {}): Started {
  const started: Started = { app: undefined as unknown as FastifyInstance, lines: [], calls: 0 };
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const line of chunk.toString('utf8').split('\n').filter((text) => text !== '')) {
        started.lines.push(JSON.parse(line) as Record<string, unknown>);
      }
      done();
    },
  });
  const settings = loadSettings({ RECEIVER_URL, RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN, ...env });
  started.app = signedIn(buildApp({
    settings,
    logger: { level: 'info', stream },
    fetch: async () => {
      started.calls += 1;
      return new Response('{}', { status: 500 });
    },
  }));
  openApps.push(started.app);
  return started;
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

describe('req-1204-framework-error-envelopes: AC-1 a bad URL gets 400 in the BFF envelope', () => {
  it.each(['/%E0%A4%A', '/v1/webhooks/%E0%A4%A'])('answers %s with 400 VALIDATION_ERROR', async (url) => {
    const bff = startBff();
    const reply = await bff.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${READ_TOKEN}` } });
    expectEnvelope(reply, 400, 'VALIDATION_ERROR', 'The request cannot be read.');
    expect(reply.body).not.toContain('%E0%A4%A');
    expect(bff.calls).toBe(0);
    expect(bff.lines.filter((line) => (line.level as number) >= 50)).toEqual([]);
    expect(JSON.stringify(bff.lines)).not.toContain('%E0%A4%A');
  });
});

describe('req-1204-framework-error-envelopes: AC-2 a long path part gets 404, never 414', () => {
  it('answers a 1100-letter webhook id with 404 NOT_FOUND', async () => {
    const bff = startBff();
    const reply = await bff.app.inject({ method: 'GET', url: `/v1/webhooks/${LONG_ID}` });
    expectEnvelope(reply, 404, 'NOT_FOUND', 'The route does not exist.');
    expect(reply.body).not.toContain(LONG_ID);
    expect(bff.calls).toBe(0);
    expect(bff.lines.filter((line) => (line.level as number) >= 50)).toEqual([]);
    expect(JSON.stringify(bff.lines)).not.toContain(LONG_ID);
  });
});

describe('req-1204-framework-error-envelopes: CORS headers match other error replies', () => {
  it.each([
    ['a bad URL', '/%E0%A4%A', 400],
    ['a long webhook id', `/v1/webhooks/${LONG_ID}`, 404],
    ['an unknown path', '/no-such-route', 404],
  ])('sets vary and the allowed origin on %s', async (_name, url, status) => {
    const bff = startBff({ BFF_ALLOWED_ORIGIN: ORIGIN });
    const reply = await bff.app.inject({ method: 'GET', url, headers: { origin: ORIGIN } });
    expect(reply.statusCode).toBe(status);
    expect(reply.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(reply.headers.vary).toBe('Origin');
  });
});

describe('req-1204-framework-error-envelopes: the contract lists the 400 reply', () => {
  it('lists 400 BadRequest on GET /v1/webhooks/{id} at version 0.13.0', () => {
    const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));
    expect(contract.info.version).toBe('0.13.0');
    expect(contract.paths['/v1/webhooks/{id}'].get.responses['400']).toEqual({
      $ref: '#/components/responses/BadRequest',
    });
  });
});

describe('req-1204-framework-error-envelopes: S-006 every BFF reply carries nosniff', () => {
  it.each([
    ['an ordinary 404', '/no-such-route', 404],
    ['a 400 for a bad limit', '/v1/webhooks?limit=abc', 400],
    ['a 502 for a receiver fault', '/v1/webhooks', 502],
    ['a 200 from /health', '/health', 200],
  ])('sets nosniff on %s', async (_name, url, status) => {
    const bff = startBff({ BFF_ALLOWED_ORIGIN: ORIGIN });
    const reply = await bff.app.inject({ method: 'GET', url, headers: { origin: ORIGIN } });
    expect(reply.statusCode).toBe(status);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(reply.headers.vary).toBe('Origin');
  });
});
