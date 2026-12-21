// REQ-1104 receiver part: the svix-id and the read path id follow the EventId pattern
// ^[A-Za-z0-9_-]{1,128}$. ADR-0031 places the receipt check after the signature check and
// before the repeat check.

import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

interface ListBody {
  data: { id: string }[];
}

interface Receiver {
  app: FastifyInstance;
  secret: string;
  readToken: string;
}

const apps: FastifyInstance[] = [];

function newReceiver(): Receiver {
  const secret = `whsec_${randomBytes(24).toString('base64')}`;
  const readToken = randomBytes(24).toString('base64url');
  const settings = loadSettings({
    RECEIVER_SIGNING_SECRET: secret,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: readToken,
  });
  const app = buildApp({ settings });
  apps.push(app);
  return { app, secret, readToken };
}

function payload(): string {
  const stamp = '2026-12-13T09:00:00.000Z';
  return JSON.stringify({
    id: randomUUID(),
    type: 'product.created',
    occurredAt: stamp,
    data: {
      id: randomUUID(),
      name: 'Sentinel Product',
      price: { amount: 1250, currency: 'GBP' },
      createdAt: stamp,
      updatedAt: stamp,
    },
  });
}

function signedHeaders(secret: string, msgId: string, body: string): Record<string, string> {
  const at = new Date();
  return {
    'content-type': 'application/json',
    'svix-id': msgId,
    'svix-timestamp': String(Math.floor(at.getTime() / 1000)),
    'svix-signature': new Webhook(secret).sign(msgId, at, body),
  };
}

function deliver(app: FastifyInstance, headers: Record<string, string>, body: string) {
  return app.inject({ method: 'POST', url: '/webhooks', headers, payload: body });
}

function read(receiver: Receiver, url: string) {
  return receiver.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${receiver.readToken}` } });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-1104-receiver-bff-ids: receiver svix-id pattern on receipt', () => {
  it('AC-1: refuses a signed svix-id outside the pattern with 400 and stores nothing', async () => {
    const receiver = newReceiver();
    const body = payload();

    const reply = await deliver(receiver.app, signedHeaders(receiver.secret, 'msg.dot', body), body);

    expect(reply.statusCode).toBe(400);
    const error = reply.json<ErrorBody>().error;
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details?.map((detail) => detail.field)).toContain('svix-id');
    expect(JSON.stringify(error)).not.toContain('msg.dot');

    const list = await read(receiver, '/v1/events');
    expect(list.json<ListBody>().data).toHaveLength(0);
  });

  it('AC-1: refuses a repeat of the odd svix-id again, so the repeat set recorded nothing', async () => {
    const receiver = newReceiver();
    const body = payload();
    const headers = signedHeaders(receiver.secret, 'msg.dot', body);

    await deliver(receiver.app, headers, body);
    const repeat = await deliver(receiver.app, headers, body);

    expect(repeat.statusCode).toBe(400);
  });

  it('AC-1: stores the same delivery signed with svix-id msg_dot', async () => {
    const receiver = newReceiver();
    const body = payload();

    const reply = await deliver(receiver.app, signedHeaders(receiver.secret, 'msg_dot', body), body);

    expect(reply.statusCode).toBe(204);
    const list = await read(receiver, '/v1/events');
    expect(list.json<ListBody>().data.map((event) => event.id)).toEqual(['msg_dot']);
  });

  it('AC-1: answers the fixed 401 for an unsigned or wrongly signed odd svix-id', async () => {
    const receiver = newReceiver();
    const body = payload();
    const unsigned = { 'content-type': 'application/json', 'svix-id': 'msg.dot' };
    const wrong = signedHeaders(`whsec_${randomBytes(24).toString('base64')}`, 'msg.dot', body);

    for (const headers of [unsigned, wrong]) {
      const reply = await deliver(receiver.app, headers, body);
      expect(reply.statusCode).toBe(401);
      expect(reply.json<ErrorBody>().error.code).toBe('UNAUTHORIZED');
    }
  });

  it('AC-1: refuses a signed svix-id of 129 characters and accepts one of 128', async () => {
    const receiver = newReceiver();
    const body = payload();

    const long = await deliver(receiver.app, signedHeaders(receiver.secret, 'a'.repeat(129), body), body);
    const edge = await deliver(receiver.app, signedHeaders(receiver.secret, 'a'.repeat(128), body), body);

    expect(long.statusCode).toBe(400);
    expect(edge.statusCode).toBe(204);
    // Fastify's default maxParamLength of 100 would answer 414 here.
    expect((await read(receiver, `/v1/events/${'a'.repeat(128)}`)).statusCode).toBe(200);
  });

  it('sets the param length through routerOptions, so Fastify fires no FSTDEP022 warning', () => {
    newReceiver();
    const warnings = createRequire(import.meta.url)('fastify/lib/warnings.js') as { FSTDEP022: { emitted: boolean } };
    expect(warnings.FSTDEP022.emitted).toBe(false);
  });
});

describe('req-1104-receiver-bff-ids: receiver path id pattern on read', () => {
  it('AC-2: answers 404 NOT_FOUND for an id outside the pattern', async () => {
    const receiver = newReceiver();
    const body = payload();
    await deliver(receiver.app, signedHeaders(receiver.secret, 'msg_1', body), body);

    for (const url of ['/v1/events/msg.dot', `/v1/events/${'a'.repeat(129)}`]) {
      const reply = await read(receiver, url);
      expect(reply.statusCode).toBe(404);
      expect(reply.json<ErrorBody>().error.code).toBe('NOT_FOUND');
    }
    expect((await read(receiver, '/v1/events/msg_1')).statusCode).toBe(200);
  });
});
