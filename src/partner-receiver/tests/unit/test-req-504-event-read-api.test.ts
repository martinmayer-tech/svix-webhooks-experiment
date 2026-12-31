// Module interface these tests import (the implementer provides it):
//
// ../../src/settings.js
//   loadSettings(env: Record<string, string | undefined>): ReceiverSettings
//     Settings fields used here: signingSecret, authType, authToken, readToken.
//     Throws an Error whose message names the bad variable and holds no secret value.
//
// ../../src/app.js
//   buildApp(options: { settings: ReceiverSettings; logger?: Writable; now?: () => Date }): FastifyInstance
//
// Routes used:
//   POST /webhooks            seeds events (auth type none, signed with RECEIVER_SIGNING_SECRET)
//   GET /v1/events            Authorization: Bearer {RECEIVER_READ_TOKEN}
//                             query: limit (1 to 100, default 20), cursor (opaque, from nextCursor),
//                             eventType (one of the 11 api-events types)
//                             reply: { data, nextCursor, stats: { total, byEventType } }
//                             stats count the whole store, whatever the filter (ADR-0021).
//   GET /v1/events/{id}       one stored event, or 404 NOT_FOUND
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

const ALL_EVENT_TYPES = [
  'product.created',
  'product.updated',
  'product.deleted',
  'category.created',
  'category.updated',
  'category.deleted',
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'order.created',
  'order.status-changed',
];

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

function receiverFor(env: Env): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env) });
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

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

function readHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

function listEvents(app: FastifyInstance, token: string, query = '') {
  return app.inject({ method: 'GET', url: `/v1/events${query}`, headers: readHeaders(token) });
}

const STAMP = '2026-12-13T09:00:00.000Z';

function productCreatedBody(): Record<string, unknown> {
  return {
    id: randomUUID(),
    type: 'product.created',
    occurredAt: STAMP,
    data: {
      id: randomUUID(),
      name: 'Sentinel Product',
      price: { amount: 1250, currency: 'GBP' },
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  };
}

function orderCreatedBody(): Record<string, unknown> {
  const productId = randomUUID();
  return {
    id: randomUUID(),
    type: 'order.created',
    partnerId: 'app_2test',
    occurredAt: STAMP,
    data: {
      id: randomUUID(),
      partnerId: 'app_2test',
      customerId: randomUUID(),
      status: 'pending',
      lines: [
        {
          productId,
          name: 'Sentinel Product',
          quantity: 2,
          unitPrice: { amount: 500, currency: 'GBP' },
          lineTotal: { amount: 1000, currency: 'GBP' },
        },
      ],
      total: { amount: 1000, currency: 'GBP' },
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  };
}

// Seeds `count` events with ids msg_0 .. msg_{count-1}. Positions 0, 1, 5, 6, ... are order.created.
// Returns the ids in receipt order.
async function seed(app: FastifyInstance, secret: string, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const isOrder = index % 5 < 2;
    const body = isOrder ? orderCreatedBody() : productCreatedBody();
    const payload = JSON.stringify(body);
    const msgId = `msg_${index}`;
    const res = await deliver(app, signedHeaders(secret, msgId, payload), payload);
    expect(res.statusCode).toBe(204);
    ids.push(msgId);
  }
  return ids;
}

describe('req-504-event-read-api: AC-1 the read token guards both routes', () => {
  it('req-504-event-read-api: AC-1 GET /v1/events with no token gets 401 UNAUTHORIZED and no reply holds the event', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const body = productCreatedBody();
    const payload = JSON.stringify(body);
    await deliver(app, signedHeaders(secret, 'msg_1', payload), payload);

    const res = await app.inject({ method: 'GET', url: '/v1/events' });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(res.body).not.toContain(body.id as string);
  });

  it('req-504-event-read-api: AC-1 GET /v1/events with the read token last character changed gets 401 UNAUTHORIZED', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const body = productCreatedBody();
    const payload = JSON.stringify(body);
    await deliver(app, signedHeaders(secret, 'msg_1', payload), payload);
    const changed = `${readToken.slice(0, -1)}${readToken.endsWith('A') ? 'B' : 'A'}`;

    const res = await listEvents(app, changed);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(res.body).not.toContain(body.id as string);
  });

  it('req-504-event-read-api: AC-1 GET /v1/events/{id} with no token gets 401 UNAUTHORIZED and no reply holds the event', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const body = productCreatedBody();
    const payload = JSON.stringify(body);
    await deliver(app, signedHeaders(secret, 'msg_1', payload), payload);

    const res = await app.inject({ method: 'GET', url: '/v1/events/msg_1' });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(res.body).not.toContain(body.id as string);
  });

  it('req-504-event-read-api: AC-1 GET /v1/events/{id} with the read token last character changed gets 401 UNAUTHORIZED', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const body = productCreatedBody();
    const payload = JSON.stringify(body);
    await deliver(app, signedHeaders(secret, 'msg_1', payload), payload);
    const changed = `${readToken.slice(0, -1)}${readToken.endsWith('A') ? 'B' : 'A'}`;

    const res = await app.inject({ method: 'GET', url: '/v1/events/msg_1', headers: readHeaders(changed) });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(res.body).not.toContain(body.id as string);
  });
});

describe('req-504-event-read-api: AC-1 edge cases of the read token', () => {
  it('req-504-event-read-api: AC-1 the read token sent under the Basic scheme gets 401', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const readToken = env.RECEIVER_READ_TOKEN as string;

    const res = await app.inject({
      method: 'GET',
      url: '/v1/events',
      headers: { authorization: `Basic ${readToken}` },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-504-event-read-api: AC-1 the delivery bearer token is not accepted as the read token', async () => {
    const deliveryToken = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: deliveryToken });
    const app = receiverFor(env);

    const list = await listEvents(app, deliveryToken);
    const single = await app.inject({ method: 'GET', url: '/v1/events/msg_1', headers: readHeaders(deliveryToken) });

    expect(list.statusCode).toBe(401);
    expect(list.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(single.statusCode).toBe(401);
    expect(single.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-504-event-read-api: AC-1 the signing secret is not accepted as the read token', async () => {
    const env = baseEnv();
    const app = receiverFor(env);

    const res = await listEvents(app, env.RECEIVER_SIGNING_SECRET as string);

    expect(res.statusCode).toBe(401);
  });
});

describe('req-504-event-read-api: AC-2 order, filter, and paging', () => {
  it('req-504-event-read-api: AC-2 following nextCursor with limit 10 gives pages of 10, 10, and 5, newest first, and the last nextCursor is null', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const ids = await seed(app, secret, 25);
    const newestFirst = [...ids].reverse();

    const first = (await listEvents(app, readToken, '?limit=10')).json() as ListBody;
    const second = (
      await listEvents(app, readToken, `?limit=10&cursor=${encodeURIComponent(first.nextCursor ?? '')}`)
    ).json() as ListBody;
    const third = (
      await listEvents(app, readToken, `?limit=10&cursor=${encodeURIComponent(second.nextCursor ?? '')}`)
    ).json() as ListBody;

    expect(typeof first.nextCursor).toBe('string');
    expect(typeof second.nextCursor).toBe('string');
    expect(first.data.map((event) => event.id)).toEqual(newestFirst.slice(0, 10));
    expect(second.data.map((event) => event.id)).toEqual(newestFirst.slice(10, 20));
    expect(third.data.map((event) => event.id)).toEqual(newestFirst.slice(20));
    expect(third.data).toHaveLength(5);
    expect(third.nextCursor).toBeNull();
  });

  it('req-504-event-read-api: AC-2 eventType order.created returns only the 10 order.created events, newest first', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const ids = await seed(app, secret, 25);
    const orderIds = ids.filter((_, index) => index % 5 < 2).reverse();

    const res = await listEvents(app, readToken, '?eventType=order.created&limit=100');

    expect(res.statusCode).toBe(200);
    const body = res.json() as ListBody;
    expect(body.data.map((event) => event.id)).toEqual(orderIds);
    expect(body.data.every((event) => event.eventType === 'order.created')).toBe(true);
    expect(body.nextCursor).toBeNull();
  });

  it('req-504-event-read-api: AC-2 stats count the whole store under a filter, so total is 25 and byEventType holds both types', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    await seed(app, secret, 25);

    const filtered = (await listEvents(app, readToken, '?eventType=order.created')).json() as ListBody;
    const unfiltered = (await listEvents(app, readToken)).json() as ListBody;

    const expected = { total: 25, byEventType: { 'order.created': 10, 'product.created': 15 } };
    expect(filtered.stats).toEqual(expected);
    expect(unfiltered.stats).toEqual(expected);
  });

  it('req-504-event-read-api: AC-2 a filtered list pages with the same cursor rule, limit 4 gives pages of 4, 4, and 2', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const ids = await seed(app, secret, 25);
    const orderIds = ids.filter((_, index) => index % 5 < 2).reverse();

    const first = (await listEvents(app, readToken, '?eventType=order.created&limit=4')).json() as ListBody;
    const second = (
      await listEvents(app, readToken, `?eventType=order.created&limit=4&cursor=${encodeURIComponent(first.nextCursor ?? '')}`)
    ).json() as ListBody;
    const third = (
      await listEvents(app, readToken, `?eventType=order.created&limit=4&cursor=${encodeURIComponent(second.nextCursor ?? '')}`)
    ).json() as ListBody;

    expect(first.data.map((event) => event.id)).toEqual(orderIds.slice(0, 4));
    expect(second.data.map((event) => event.id)).toEqual(orderIds.slice(4, 8));
    expect(third.data.map((event) => event.id)).toEqual(orderIds.slice(8));
    expect(third.nextCursor).toBeNull();
  });

  it('req-504-event-read-api: AC-2 with no limit the page holds 20 events and nextCursor is set', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    await seed(app, secret, 25);

    const res = (await listEvents(app, readToken)).json() as ListBody;

    expect(res.data).toHaveLength(20);
    expect(typeof res.nextCursor).toBe('string');
  });

  it('req-504-event-read-api: AC-2 each list item holds exactly the six stored event fields', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    await seed(app, secret, 3);

    const res = (await listEvents(app, readToken)).json() as ListBody;

    for (const event of res.data) {
      expect(Object.keys(event).sort()).toEqual(['data', 'eventId', 'eventType', 'id', 'occurredAt', 'receivedAt']);
    }
  });
});

describe('req-504-event-read-api: AC-3 empty store and one event', () => {
  it('req-504-event-read-api: AC-3 an empty store lists 200 with data [], nextCursor null, and stats total 0 and byEventType {}', async () => {
    const env = baseEnv();
    const app = receiverFor(env);

    const res = await listEvents(app, env.RECEIVER_READ_TOKEN as string);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: [], nextCursor: null, stats: { total: 0, byEventType: {} } });
  });

  it('req-504-event-read-api: AC-3 reading msg_none from an empty store gets 404 NOT_FOUND', async () => {
    const env = baseEnv();
    const app = receiverFor(env);

    const res = await app.inject({
      method: 'GET',
      url: '/v1/events/msg_none',
      headers: readHeaders(env.RECEIVER_READ_TOKEN as string),
    });

    expect(res.statusCode).toBe(404);
    expect((res.json() as ErrorBody).error.code).toBe('NOT_FOUND');
  });

  it('req-504-event-read-api: AC-3 reading a stored event by id returns the six fields with the svix-id as id', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const body = productCreatedBody();
    const payload = JSON.stringify(body);
    await deliver(app, signedHeaders(secret, 'msg_1', payload), payload);

    const res = await app.inject({
      method: 'GET',
      url: '/v1/events/msg_1',
      headers: readHeaders(env.RECEIVER_READ_TOKEN as string),
    });

    expect(res.statusCode).toBe(200);
    const event = res.json() as StoredEvent;
    expect(event).toMatchObject({
      id: 'msg_1',
      eventId: body.id,
      eventType: 'product.created',
      occurredAt: STAMP,
      data: body.data,
    });
    expect(typeof event.receivedAt).toBe('string');
  });
});

describe('req-504-event-read-api: query bounds and bad queries', () => {
  for (const limit of ['0', '101', 'abc', '1.5', '-1']) {
    it(`req-504-event-read-api: limit ${limit} gets 400 VALIDATION_ERROR with details naming limit`, async () => {
      const env = baseEnv();
      const app = receiverFor(env);
      await seed(app, env.RECEIVER_SIGNING_SECRET as string, 2);

      const res = await listEvents(app, env.RECEIVER_READ_TOKEN as string, `?limit=${limit}`);

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details?.map((detail) => detail.field)).toContain('limit');
    });
  }

  for (const limit of ['1', '100']) {
    it(`req-504-event-read-api: limit ${limit} is a valid bound and gets 200`, async () => {
      const env = baseEnv();
      const app = receiverFor(env);
      await seed(app, env.RECEIVER_SIGNING_SECRET as string, 2);

      const res = await listEvents(app, env.RECEIVER_READ_TOKEN as string, `?limit=${limit}`);

      expect(res.statusCode).toBe(200);
      expect((res.json() as ListBody).data.length).toBeLessThanOrEqual(Number(limit));
    });
  }

  it('req-504-event-read-api: an eventType outside the 11 api-events types gets 400 VALIDATION_ERROR with details naming eventType', async () => {
    const env = baseEnv();
    const app = receiverFor(env);

    const res = await listEvents(app, env.RECEIVER_READ_TOKEN as string, '?eventType=order.shipped');

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.map((detail) => detail.field)).toContain('eventType');
  });

  it('req-504-event-read-api: every one of the 11 event types is a valid filter and gets 200', async () => {
    const env = baseEnv();
    const app = receiverFor(env);
    const readToken = env.RECEIVER_READ_TOKEN as string;

    for (const eventType of ALL_EVENT_TYPES) {
      const res = await listEvents(app, readToken, `?eventType=${eventType}`);
      expect(res.statusCode, eventType).toBe(200);
    }
  });

  for (const cursor of ['not-a-cursor!', 'a'.repeat(201)]) {
    it(`req-504-event-read-api: a bad cursor of ${cursor.length} characters gets 400 VALIDATION_ERROR with details naming cursor`, async () => {
      const env = baseEnv();
      const app = receiverFor(env);
      await seed(app, env.RECEIVER_SIGNING_SECRET as string, 2);

      const res = await listEvents(app, env.RECEIVER_READ_TOKEN as string, `?cursor=${encodeURIComponent(cursor)}`);

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details?.map((detail) => detail.field)).toContain('cursor');
    });
  }
});
