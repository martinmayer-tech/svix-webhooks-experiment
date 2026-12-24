// REQ-1204 receiver part: router errors answer in the receiver envelope. ADR-0032 maps a bad URL
// to 400 VALIDATION_ERROR and a path part over the parameter limit to 404 NOT_FOUND, never 414.

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

interface Receiver {
  app: FastifyInstance;
  readToken: string;
  lines: string[];
}

const apps: FastifyInstance[] = [];

function newReceiver(): Receiver {
  const readToken = randomBytes(24).toString('base64url');
  const settings = loadSettings({
    RECEIVER_SIGNING_SECRET: `whsec_${randomBytes(24).toString('base64')}`,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: readToken,
  });
  const lines: string[] = [];
  const logger = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(...chunk.toString('utf8').split('\n').filter((line) => line !== ''));
      done();
    },
  });
  const app = buildApp({ settings, logger });
  apps.push(app);
  return { app, readToken, lines };
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function levels(lines: string[]): number[] {
  return lines.map((line) => (JSON.parse(line) as { level: number }).level);
}

describe('req-1204-framework-error-envelopes: receiver router errors', () => {
  it.each(['/%E0%A4%A', '/v1/events/%E0%A4%A'])('answers a bad URL %s with 400 VALIDATION_ERROR', async (url) => {
    const { app, readToken, lines } = newReceiver();
    const reply = await app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${readToken}` } });

    expect(reply.statusCode).toBe(400);
    expect(reply.headers['content-type']).toMatch(/^application\/json/);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.json()).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' } });
    expect(reply.body).not.toContain('%E0%A4%A');
    expect(lines.join('\n')).not.toContain('%E0%A4%A');
    expect(levels(lines).every((level) => level < 50)).toBe(true);
  });

  it('answers a path part over 1024 characters with 404 NOT_FOUND, never 414', async () => {
    const { app, readToken, lines } = newReceiver();
    const id = 'b'.repeat(1100);
    const reply = await app.inject({
      method: 'GET',
      url: `/v1/events/${id}`,
      headers: { authorization: `Bearer ${readToken}` },
    });

    expect(reply.statusCode).toBe(404);
    expect(reply.headers['content-type']).toMatch(/^application\/json/);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'The route does not exist.' } });
    expect(reply.body).not.toContain(id);
    expect(lines.join('\n')).not.toContain(id);
    expect(levels(lines).every((level) => level < 50)).toBe(true);
  });

  it('lists 400 on GET /v1/events/{id} in contract version 0.11.0', () => {
    const contract = readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8');
    const route = contract.split('  /v1/events/{id}:\n')[1]?.split('\ncomponents:')[0] ?? '';

    expect(contract).toMatch(/^ {2}version: 0\.11\.0$/m);
    expect(route).toContain("'400':\n          $ref: '#/components/responses/BadRequest'");
  });
});

describe('req-1204-framework-error-envelopes: S-006 every receiver reply carries nosniff', () => {
  it.each([
    ['an ordinary 404', '/no-such-route', 'read', 404],
    ['a 400 for a bad limit', '/v1/events?limit=abc', 'read', 400],
    ['a 401 with no token', '/v1/events', 'none', 401],
    ['a 200 from /health', '/health', 'none', 200],
  ])('sets nosniff on %s', async (_name, url, auth, status) => {
    const { app, readToken } = newReceiver();
    const headers = auth === 'read' ? { authorization: `Bearer ${readToken}` } : {};
    const reply = await app.inject({ method: 'GET', url, headers });
    expect(reply.statusCode).toBe(status);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
  });
});
