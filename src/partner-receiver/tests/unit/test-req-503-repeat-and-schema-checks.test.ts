// Module interface these tests import (the implementer provides it):
//
// ../../src/settings.js
//   loadSettings(env: Record<string, string | undefined>): ReceiverSettings
//     Settings fields used here: signingSecret, authType, readToken, maxEvents.
//     Throws an Error whose message names the bad variable and holds no secret value.
//
// ../../src/app.js
//   buildApp(options: { settings: ReceiverSettings; logger?: Writable; now?: () => Date }): FastifyInstance
//     now: the receiver clock for receivedAt.
//
// Routes used: POST /webhooks, GET /v1/events (read token), GET /v1/events/{id} (read token).
// Stored event: { id, eventId, eventType, occurredAt, receivedAt, data }.
// Errors use the envelope { error: { code, message, details? } }, where details is [{ field, message }].

import { randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

type Env = Record<string, string | undefined>;

interface StoredEvent {
  id: string;
  eventId: string;
  eventType: string;
  occurredAt: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

interface ListBody {
  data: StoredEvent[];
  nextCursor: string | null;
  stats: { total: number; byEventType: Record<string, number> };
}

interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

const KIB = 1024;

function newSecret(): string {
  return `whsec_${randomBytes(24).toString('base64')}`;
}

// 24 random bytes in base64url give exactly 32 characters.
function newToken(): string {
  return randomBytes(24).toString('base64url');
}

function baseEnv(overrides: Env = {}): Env {
  return {
    RECEIVER_SIGNING_SECRET: newSecret(),
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: newToken(),
    ...overrides,
  };
}

const apps: FastifyInstance[] = [];

function receiverFor(env: Env, options: { now?: () => Date } = {}): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env), ...options });
  apps.push(app);
  return app;
}

// The Svix headers for one delivery. The signature covers the raw payload text, as Svix signs it.
function signedHeaders(secret: string, msgId: string, payload: string, at: Date = new Date()): Record<string, string> {
  return {
    'content-type': 'application/json',
    'svix-id': msgId,
    'svix-timestamp': String(Math.floor(at.getTime() / 1000)),
    'svix-signature': new Webhook(secret).sign(msgId, at, payload),
  };
}

function deliver(app: FastifyInstance, headers: Record<string, string>, payload: string) {
  return app.inject({ method: 'POST', url: '/webhooks', headers, payload });
}

function listEvents(app: FastifyInstance, readToken: string, query = '') {
  return app.inject({
    method: 'GET',
    url: `/v1/events${query}`,
    headers: { authorization: `Bearer ${readToken}` },
  });
}

function productCreatedBody(options: { name?: string; description?: string } = {}): Record<string, unknown> {
  const stamp = '2026-12-13T09:00:00.000Z';
  return {
    id: randomUUID(),
    type: 'product.created',
    occurredAt: stamp,
    data: {
      id: randomUUID(),
      name: options.name ?? 'Sentinel Product',
      ...(options.description !== undefined ? { description: options.description } : {}),
      price: { amount: 1250, currency: 'GBP' },
      createdAt: stamp,
      updatedAt: stamp,
    },
  };
}

// A valid product.created body whose UTF-8 byte length is exactly `bytes`. The padding is ASCII.
function productBodyOfBytes(bytes: number): string {
  const base = Buffer.byteLength(JSON.stringify(productCreatedBody({ description: '' })), 'utf8');
  return JSON.stringify(productCreatedBody({ description: 'x'.repeat(bytes - base) }));
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-503-repeat-and-schema-checks: AC-1 a repeat keeps one event', () => {
  it('req-503-repeat-and-schema-checks: AC-1 a second validly signed delivery with svix-id msg_1 gets 204 and the store holds one event with id msg_1', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const first = JSON.stringify(productCreatedBody({ name: 'Original Name' }));
    const second = JSON.stringify(productCreatedBody({ name: 'Second Name' }));

    const stored = await deliver(app, signedHeaders(secret, 'msg_1', first), first);
    const repeat = await deliver(app, signedHeaders(secret, 'msg_1', second), second);

    expect(stored.statusCode).toBe(204);
    expect(repeat.statusCode).toBe(204);
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.data.map((event) => event.id)).toEqual(['msg_1']);
    expect(list.stats.total).toBe(1);
  });

  it('req-503-repeat-and-schema-checks: AC-1 a repeat changes nothing, so the stored data stays from the first delivery', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const first = JSON.stringify(productCreatedBody({ name: 'Original Name' }));
    const second = JSON.stringify(productCreatedBody({ name: 'Second Name' }));

    await deliver(app, signedHeaders(secret, 'msg_1', first), first);
    await deliver(app, signedHeaders(secret, 'msg_1', second), second);

    const res = await app.inject({
      method: 'GET',
      url: '/v1/events/msg_1',
      headers: { authorization: `Bearer ${env.RECEIVER_READ_TOKEN as string}` },
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as StoredEvent).data).toMatchObject({ name: 'Original Name' });
  });

  it('req-503-repeat-and-schema-checks: AC-1 a repeat with a body that breaks the schema gets 204, because the schema check does not run for a repeat', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const valid = JSON.stringify(productCreatedBody());
    const broken = productCreatedBody();
    delete (broken.data as Record<string, unknown>).name;
    const brokenPayload = JSON.stringify(broken);

    await deliver(app, signedHeaders(secret, 'msg_repeat_broken', valid), valid);
    const repeat = await deliver(app, signedHeaders(secret, 'msg_repeat_broken', brokenPayload), brokenPayload);

    expect(repeat.statusCode).toBe(204);
  });
});

describe('req-503-repeat-and-schema-checks: AC-2 schema break', () => {
  it('req-503-repeat-and-schema-checks: AC-2 a signed product.created with no data.name gets 400 VALIDATION_ERROR, the first detail names /data, and the store stays empty', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const broken = productCreatedBody();
    delete (broken.data as Record<string, unknown>).name;
    const payload = JSON.stringify(broken);

    const res = await deliver(app, signedHeaders(secret, 'msg_schema_1', payload), payload);

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.[0]?.field).toBe('/data');
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.stats.total).toBe(0);
  });

  it('req-503-repeat-and-schema-checks: AC-2 a signed body of [1] gets 400 VALIDATION_ERROR and the store stays empty', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = '[1]';

    const res = await deliver(app, signedHeaders(secret, 'msg_array', payload), payload);

    expect(res.statusCode).toBe(400);
    expect((res.json() as ErrorBody).error.code).toBe('VALIDATION_ERROR');
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.stats.total).toBe(0);
  });

  it('req-503-repeat-and-schema-checks: AC-2 a signed body that is not JSON gets 400 VALIDATION_ERROR', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = 'not json {';

    const res = await deliver(app, signedHeaders(secret, 'msg_not_json', payload), payload);

    expect(res.statusCode).toBe(400);
    expect((res.json() as ErrorBody).error.code).toBe('VALIDATION_ERROR');
  });

  it('req-503-repeat-and-schema-checks: AC-2 a signed body with an unknown type gets 400 VALIDATION_ERROR', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const unknownType = { ...productCreatedBody(), type: 'user.created' };
    const payload = JSON.stringify(unknownType);

    const res = await deliver(app, signedHeaders(secret, 'msg_unknown_type', payload), payload);

    expect(res.statusCode).toBe(400);
    expect((res.json() as ErrorBody).error.code).toBe('VALIDATION_ERROR');
  });

  it('req-503-repeat-and-schema-checks: AC-2 a 400 does not record the svix-id, so a valid resend with the same svix-id gets 204 and is stored', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const broken = productCreatedBody();
    delete (broken.data as Record<string, unknown>).name;
    const brokenPayload = JSON.stringify(broken);
    const validPayload = JSON.stringify(productCreatedBody());

    const rejected = await deliver(app, signedHeaders(secret, 'msg_9', brokenPayload), brokenPayload);
    const resent = await deliver(app, signedHeaders(secret, 'msg_9', validPayload), validPayload);

    expect(rejected.statusCode).toBe(400);
    expect(resent.statusCode).toBe(204);
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.data.map((event) => event.id)).toEqual(['msg_9']);
  });
});

describe('req-503-repeat-and-schema-checks: a new valid message stores its fields', () => {
  it('req-503-repeat-and-schema-checks: a new valid message gets 204 and stores id, eventId, eventType, occurredAt, data, and receivedAt from the receiver clock', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const receiverClock = new Date('2026-12-13T10:15:00.000Z');
    const app = receiverFor(env, { now: () => receiverClock });
    const body = productCreatedBody({ name: 'Field Check' });
    const payload = JSON.stringify(body);

    const res = await deliver(app, signedHeaders(secret, 'msg_fields_1', payload), payload);

    expect(res.statusCode).toBe(204);
    const stored = await app.inject({
      method: 'GET',
      url: '/v1/events/msg_fields_1',
      headers: { authorization: `Bearer ${env.RECEIVER_READ_TOKEN as string}` },
    });
    expect(stored.statusCode).toBe(200);
    expect(stored.json()).toEqual({
      id: 'msg_fields_1',
      eventId: body.id,
      eventType: 'product.created',
      occurredAt: '2026-12-13T09:00:00.000Z',
      receivedAt: '2026-12-13T10:15:00.000Z',
      data: body.data,
    });
  });
});

describe('req-503-repeat-and-schema-checks: AC-3 size bounds', () => {
  it('req-503-repeat-and-schema-checks: AC-3 with maxEvents 3, four new deliveries keep the newest three and the evicted oldest is gone', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none', RECEIVER_MAX_EVENTS: '3' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);

    for (const msgId of ['msg_1', 'msg_2', 'msg_3', 'msg_4']) {
      const payload = JSON.stringify(productCreatedBody());
      const res = await deliver(app, signedHeaders(secret, msgId, payload), payload);
      expect(res.statusCode).toBe(204);
    }

    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.data.map((event) => event.id)).toEqual(['msg_4', 'msg_3', 'msg_2']);
    expect(list.stats.total).toBe(3);
    const evicted = await app.inject({
      method: 'GET',
      url: '/v1/events/msg_1',
      headers: { authorization: `Bearer ${env.RECEIVER_READ_TOKEN as string}` },
    });
    expect(evicted.statusCode).toBe(404);
  });

  it('req-503-repeat-and-schema-checks: AC-3 a signed body of 300 KiB gets 413 PAYLOAD_TOO_LARGE and the store keeps its three events', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none', RECEIVER_MAX_EVENTS: '3' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    for (const msgId of ['msg_1', 'msg_2', 'msg_3', 'msg_4']) {
      const payload = JSON.stringify(productCreatedBody());
      await deliver(app, signedHeaders(secret, msgId, payload), payload);
    }
    const large = productBodyOfBytes(300 * KIB);

    const res = await deliver(app, signedHeaders(secret, 'msg_large', large), large);

    expect(res.statusCode).toBe(413);
    expect((res.json() as ErrorBody).error.code).toBe('PAYLOAD_TOO_LARGE');
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.data.map((event) => event.id)).toEqual(['msg_4', 'msg_3', 'msg_2']);
    expect(list.stats.total).toBe(3);
  });

  it('req-503-repeat-and-schema-checks: AC-3 an evicted svix-id that comes back counts as new and is stored again', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none', RECEIVER_MAX_EVENTS: '3' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    for (const msgId of ['msg_1', 'msg_2', 'msg_3', 'msg_4']) {
      const payload = JSON.stringify(productCreatedBody());
      await deliver(app, signedHeaders(secret, msgId, payload), payload);
    }
    const again = JSON.stringify(productCreatedBody());

    const res = await deliver(app, signedHeaders(secret, 'msg_1', again), again);

    expect(res.statusCode).toBe(204);
    const list = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(list.data.map((event) => event.id)).toEqual(['msg_1', 'msg_4', 'msg_3']);
  });

  it('req-503-repeat-and-schema-checks: AC-3 a body of exactly 256 KiB is accepted and one byte more gets 413 PAYLOAD_TOO_LARGE', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const atLimit = productBodyOfBytes(256 * KIB);
    const overLimit = productBodyOfBytes(256 * KIB + 1);
    expect(Buffer.byteLength(atLimit, 'utf8')).toBe(256 * KIB);
    expect(Buffer.byteLength(overLimit, 'utf8')).toBe(256 * KIB + 1);

    const ok = await deliver(app, signedHeaders(secret, 'msg_at_limit', atLimit), atLimit);
    const over = await deliver(app, signedHeaders(secret, 'msg_over_limit', overLimit), overLimit);

    expect(ok.statusCode).toBe(204);
    expect(over.statusCode).toBe(413);
    expect((over.json() as ErrorBody).error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('req-503-repeat-and-schema-checks: AC-3 an unsigned body over 256 KiB gets 413, because the size check runs before any auth check', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() });
    const app = receiverFor(env);
    const large = productBodyOfBytes(300 * KIB);

    const res = await deliver(app, { 'content-type': 'application/json' }, large);

    expect(res.statusCode).toBe(413);
    expect((res.json() as ErrorBody).error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
