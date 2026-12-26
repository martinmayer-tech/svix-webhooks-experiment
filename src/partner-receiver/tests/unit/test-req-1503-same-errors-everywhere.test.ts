// REQ-1503 receiver part: an unknown route answers 404 before the body parser runs, whatever the
// body (ADR-0043). A known route keeps its own reply.

import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

const JSON_TYPE = { 'content-type': 'application/json' };
const NOT_FOUND = { error: { code: 'NOT_FOUND', message: 'The route does not exist.' } };
const TWO_MB = `"${'a'.repeat(2_000_000)}"`;

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function receiver(): FastifyInstance {
  const app = buildApp({
    settings: loadSettings({
      RECEIVER_SIGNING_SECRET: `whsec_${randomBytes(24).toString('base64')}`,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
    }),
  });
  apps.push(app);
  return app;
}

type Case = [string, { method: 'GET' | 'POST' | 'DELETE'; url: string; headers?: Record<string, string>; payload?: string }];

const UNKNOWN_CASES: Case[] = [
  ['a broken JSON body', { method: 'POST', url: '/nope', headers: JSON_TYPE, payload: '{bad' }],
  ['an empty JSON body', { method: 'DELETE', url: '/nope', headers: JSON_TYPE }],
  ['a 2 MB body', { method: 'POST', url: '/nope', headers: JSON_TYPE, payload: TWO_MB }],
  ['an XML body', { method: 'POST', url: '/nope', headers: { 'content-type': 'text/xml' }, payload: '<a/>' }],
  ['a 2 MB body to a known path with no such method', { method: 'POST', url: '/v1/events', headers: JSON_TYPE, payload: TWO_MB }],
  ['no body', { method: 'GET', url: '/nope' }],
];

describe('req-1503-same-errors-everywhere: AC-2 an unknown receiver route', () => {
  it.each(UNKNOWN_CASES)('answers 404 with nosniff for %s', async (_label, request) => {
    const reply = await receiver().inject(request);

    expect(reply.statusCode).toBe(404);
    expect(reply.json()).toEqual(NOT_FOUND);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('req-1503-same-errors-everywhere: AC-3 a known receiver route', () => {
  it('still answers 413 for a 300 KiB body to POST /webhooks', async () => {
    const reply = await receiver().inject({
      method: 'POST',
      url: '/webhooks',
      headers: JSON_TYPE,
      payload: 'a'.repeat(300 * 1024),
    });

    expect(reply.statusCode).toBe(413);
    expect(reply.json()).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } });
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });
});
