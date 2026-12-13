// Module interface these tests import (the implementer provides it):
//
// ../../src/settings.js
//   loadSettings(env: Record<string, string | undefined>): ReceiverSettings
//     Settings fields used here: signingSecret, authType, authToken, apiKeyHeader, apiKey,
//     basicUsername, basicPassword, readToken, maxEvents, port, host.
//     Throws an Error whose message names the bad variable and holds no secret value.
//
// ../../src/app.js
//   buildApp(options: { settings: ReceiverSettings; logger?: Writable; now?: () => Date }): FastifyInstance
//     logger: a stream that receives the JSON log lines.
//
// Routes used: POST /webhooks (Svix deliveries), GET /v1/events (read token), GET /v1/events/{id}.
// Errors use the envelope { error: { code, message, details? } }.

import { randomBytes, randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

type Env = Record<string, string | undefined>;

interface ListBody {
  data: { id: string }[];
  nextCursor: string | null;
  stats: { total: number; byEventType: Record<string, number> };
}

interface ErrorBody {
  error: { code: string; message: string };
}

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

function receiverFor(env: Env, options: { logger?: Writable; now?: () => Date } = {}): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env), ...options });
  apps.push(app);
  return app;
}

// A writable stream that keeps every chunk it receives.
function collectingStream(): { stream: Writable; text: () => string } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      chunks.push(chunk.toString());
      callback();
    },
  });
  return { stream, text: () => chunks.join('') };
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

// Drops the headers whose value is undefined, so a header can be left out.
function withoutUndefined(headers: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(headers).filter(([, value]) => value !== undefined)) as Record<
    string,
    string
  >;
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

function productCreatedPayload(name = 'Sentinel Product'): string {
  const stamp = '2026-12-13T09:00:00.000Z';
  return JSON.stringify({
    id: randomUUID(),
    type: 'product.created',
    occurredAt: stamp,
    data: {
      id: randomUUID(),
      name,
      price: { amount: 1250, currency: 'GBP' },
      createdAt: stamp,
      updatedAt: stamp,
    },
  });
}

// A 401 reply from a bearer receiver with no auth header. Every signature failure must match it.
async function authFailureBody(): Promise<unknown> {
  const app = receiverFor(baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() }));
  const res = await deliver(app, { 'content-type': 'application/json' }, productCreatedPayload());
  expect(res.statusCode).toBe(401);
  return res.json();
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-502-verified-receipt: AC-1 each auth option checks its header', () => {
  it('req-502-verified-receipt: AC-1 none accepts a validly signed delivery with no auth header and stores one event', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(app, signedHeaders(env.RECEIVER_SIGNING_SECRET as string, 'msg_none_1', payload), payload);

    expect(res.statusCode).toBe(204);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.data.map((event) => event.id)).toEqual(['msg_none_1']);
  });

  it('req-502-verified-receipt: AC-1 bearer: the right header gets 204, a missing or wrong header gets 401 UNAUTHORIZED, and the store holds one event', async () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const right = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_bearer_1', payload), authorization: `Bearer ${token}` },
      payload,
    );
    const missing = await deliver(app, signedHeaders(secret, 'msg_bearer_2', payload), payload);
    const wrong = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_bearer_3', payload), authorization: `Bearer ${newToken()}` },
      payload,
    );

    expect(right.statusCode).toBe(204);
    expect(missing.statusCode).toBe(401);
    expect(missing.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.data.map((event) => event.id)).toEqual(['msg_bearer_1']);
  });

  it('req-502-verified-receipt: AC-1 apiKey: the right X-API-Key gets 204, a missing or wrong key gets 401 UNAUTHORIZED, and the store holds one event', async () => {
    const key = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: key });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const right = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_key_1', payload), 'X-API-Key': key },
      payload,
    );
    const missing = await deliver(app, signedHeaders(secret, 'msg_key_2', payload), payload);
    const wrong = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_key_3', payload), 'X-API-Key': newToken() },
      payload,
    );

    expect(right.statusCode).toBe(204);
    expect(missing.statusCode).toBe(401);
    expect(missing.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.data.map((event) => event.id)).toEqual(['msg_key_1']);
  });

  it('req-502-verified-receipt: AC-1 basic: the right Basic header gets 204, a missing or wrong password gets 401 UNAUTHORIZED, and the store holds one event', async () => {
    const password = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_USERNAME: 'partner', RECEIVER_BASIC_PASSWORD: password });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const basic = (pair: string) => `Basic ${Buffer.from(pair).toString('base64')}`;

    const right = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_basic_1', payload), authorization: basic(`partner:${password}`) },
      payload,
    );
    const missing = await deliver(app, signedHeaders(secret, 'msg_basic_2', payload), payload);
    const wrong = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_basic_3', payload), authorization: basic(`partner:${newToken()}`) },
      payload,
    );

    expect(right.statusCode).toBe(204);
    expect(missing.statusCode).toBe(401);
    expect(missing.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.data.map((event) => event.id)).toEqual(['msg_basic_1']);
  });
});

describe('req-502-verified-receipt: AC-1 edge cases of each auth header', () => {
  it('req-502-verified-receipt: AC-1 bearer rejects the right token under the Basic scheme', async () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_bearer_scheme', payload), authorization: `Basic ${token}` },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-502-verified-receipt: AC-1 bearer rejects the right token with its last character changed', async () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const changed = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;

    const res = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_bearer_changed', payload), authorization: `Bearer ${changed}` },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-502-verified-receipt: AC-1 apiKey with the right key sent in the Authorization header gets 401', async () => {
    const key = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: key });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_key_wrong_header', payload), authorization: key },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-502-verified-receipt: AC-1 apiKey with a custom header name accepts that header and rejects the default X-API-Key', async () => {
    const key = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: key, RECEIVER_API_KEY_HEADER: 'X-Partner-Key' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const custom = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_custom_1', payload), 'X-Partner-Key': key },
      payload,
    );
    const defaultName = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_custom_2', payload), 'X-API-Key': key },
      payload,
    );

    expect(custom.statusCode).toBe(204);
    expect(defaultName.statusCode).toBe(401);
    expect(defaultName.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-502-verified-receipt: AC-1 basic with the right pair under the Bearer scheme gets 401', async () => {
    const password = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_USERNAME: 'partner', RECEIVER_BASIC_PASSWORD: password });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      {
        ...signedHeaders(secret, 'msg_basic_scheme', payload),
        authorization: `Bearer ${Buffer.from(`partner:${password}`).toString('base64')}`,
      },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-502-verified-receipt: AC-1 basic with the right username and a wrong password gets 401 and stores nothing', async () => {
    const password = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'basic', RECEIVER_BASIC_USERNAME: 'partner', RECEIVER_BASIC_PASSWORD: password });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      {
        ...signedHeaders(secret, 'msg_basic_password', payload),
        authorization: `Basic ${Buffer.from(`partner:${newToken()}`).toString('base64')}`,
      },
      payload,
    );

    expect(res.statusCode).toBe(401);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-1 none ignores a stray Authorization header and gets 204', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_none_stray', payload), authorization: 'Bearer anything-at-all' },
      payload,
    );

    expect(res.statusCode).toBe(204);
  });
});

describe('req-502-verified-receipt: AC-2 signature and timestamp', () => {
  it('req-502-verified-receipt: AC-2 a changed body with a signature for the original body gets 401 with the auth failure body and stores nothing', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const signedPayload = productCreatedPayload('Original Name');
    const sentPayload = productCreatedPayload('Changed Name');
    const reference = await authFailureBody();

    const res = await deliver(app, signedHeaders(secret, 'msg_tampered', signedPayload), sentPayload);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 a signature from a wrong secret gets 401 with the auth failure body and stores nothing', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const reference = await authFailureBody();

    const res = await deliver(app, signedHeaders(newSecret(), 'msg_wrong_secret', payload), payload);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 a delivery with no svix-signature header gets 401 with the auth failure body and stores nothing', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const reference = await authFailureBody();
    const headers = signedHeaders(secret, 'msg_no_signature', payload);

    const res = await deliver(app, withoutUndefined({ ...headers, 'svix-signature': undefined }), payload);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 a timestamp 6 minutes old gets 401 with the auth failure body and stores nothing', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const reference = await authFailureBody();
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);

    const res = await deliver(app, signedHeaders(secret, 'msg_old', payload, sixMinutesAgo), payload);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 a timestamp 4 minutes old is inside the 5-minute window and gets 204', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const fourMinutesAgo = new Date(Date.now() - 4 * 60 * 1000);

    const res = await deliver(app, signedHeaders(secret, 'msg_four_minutes', payload, fourMinutesAgo), payload);

    expect(res.statusCode).toBe(204);
  });

  it('req-502-verified-receipt: AC-2 a timestamp 6 minutes in the future gets 401 with the auth failure body', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const reference = await authFailureBody();
    const sixMinutesAhead = new Date(Date.now() + 6 * 60 * 1000);

    const res = await deliver(app, signedHeaders(secret, 'msg_future', payload, sixMinutesAhead), payload);

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
  });

  it('req-502-verified-receipt: AC-2 a missing svix-id or svix-timestamp header gets 401 and stores nothing', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const headers = signedHeaders(secret, 'msg_missing_headers', payload);

    const noId = await deliver(app, withoutUndefined({ ...headers, 'svix-id': undefined }), payload);
    const noTimestamp = await deliver(app, withoutUndefined({ ...headers, 'svix-timestamp': undefined }), payload);

    expect(noId.statusCode).toBe(401);
    expect(noTimestamp.statusCode).toBe(401);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 bad auth with a bad signature gets 401 and nothing is stored', async () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const app = receiverFor(env);
    const payload = productCreatedPayload();
    const reference = await authFailureBody();

    const res = await deliver(
      app,
      { ...signedHeaders(newSecret(), 'msg_bad_both', payload), authorization: `Bearer ${newToken()}` },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual(reference);
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 bad auth with a good signature gets 401 and nothing is stored', async () => {
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_bad_auth_good_sig', payload), authorization: `Bearer ${newToken()}` },
      payload,
    );

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    const stored = (await listEvents(app, env.RECEIVER_READ_TOKEN as string)).json() as ListBody;
    expect(stored.stats.total).toBe(0);
  });

  it('req-502-verified-receipt: AC-2 the 401 reply is the UNAUTHORIZED envelope with one fixed message that names no check', async () => {
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: newToken() });
    const app = receiverFor(env);
    const payload = productCreatedPayload();

    const res = await deliver(app, signedHeaders(newSecret(), 'msg_fixed', payload), payload);

    expect(res.statusCode).toBe(401);
    const body = res.json() as ErrorBody;
    expect(body.error.code).toBe('UNAUTHORIZED');
    expect(typeof body.error.message).toBe('string');
    expect(body.error.message).not.toMatch(/signature|timestamp|header|svix|token|secret|auth|key|basic|bearer/i);
  });
});

describe('req-502-verified-receipt: AC-3 no secret in the logs', () => {
  it('req-502-verified-receipt: AC-3 a valid delivery, a wrong token, a bad signature, and a read call leave no token, secret, signature, or body value in the logs', async () => {
    const logs = collectingStream();
    const token = newToken();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token });
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env, { logger: logs.stream });
    const payload = productCreatedPayload('Sentinel Name 7731');
    const productId = (JSON.parse(payload) as { data: { id: string } }).data.id;
    const goodHeaders = signedHeaders(secret, 'msg_log_1', payload);

    const valid = await deliver(app, { ...goodHeaders, authorization: `Bearer ${token}` }, payload);
    const wrongToken = await deliver(
      app,
      { ...signedHeaders(secret, 'msg_log_2', payload), authorization: `Bearer ${newToken()}` },
      payload,
    );
    const badSignature = await deliver(
      app,
      {
        ...signedHeaders(secret, 'msg_log_3', payload),
        authorization: `Bearer ${token}`,
        'svix-signature': `v1,${randomBytes(32).toString('base64')}`,
      },
      payload,
    );
    const read = await listEvents(app, readToken);

    expect([valid.statusCode, wrongToken.statusCode, badSignature.statusCode, read.statusCode]).toEqual([
      204, 401, 401, 200,
    ]);
    const text = logs.text();
    expect(text).toContain('/webhooks');
    for (const secretValue of [token, secret, readToken, goodHeaders['svix-signature'], 'Sentinel Name 7731', productId]) {
      expect(text).not.toContain(secretValue);
    }
  });

  it('req-502-verified-receipt: AC-3 a delivery log line holds the svix-id and the event type', async () => {
    const logs = collectingStream();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env, { logger: logs.stream });
    const payload = productCreatedPayload();

    await deliver(app, signedHeaders(secret, 'msg_log_shape', payload), payload);

    const text = logs.text();
    expect(text).toContain('msg_log_shape');
    expect(text).toContain('product.created');
  });
});

describe('req-502-verified-receipt: AC-3 a log line holds only the allowed fields', () => {
  it('req-502-verified-receipt: AC-3 request log lines hold the route and status code, but no header value, client address, or query value', async () => {
    const logs = collectingStream();
    const env = baseEnv({ RECEIVER_AUTH_TYPE: 'none' });
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env, { logger: logs.stream });
    const payload = productCreatedPayload();

    await deliver(app, { ...signedHeaders(secret, 'msg_log_fields', payload), host: 'partner-host.example' }, payload);
    await listEvents(app, env.RECEIVER_READ_TOKEN as string, '?eventType=product.created&limit=7');

    const lines = logs
      .text()
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const text = logs.text();
    expect(text).toContain('/webhooks');
    expect(text).toContain('/v1/events');
    expect(text).toContain('"statusCode":204');
    expect(text).not.toContain('partner-host.example');
    expect(text).not.toContain('127.0.0.1');
    expect(text).not.toContain('limit=7');
    for (const line of lines) {
      const req = line['req'] as Record<string, unknown> | undefined;
      if (req !== undefined) expect(Object.keys(req).sort()).toEqual(['method', 'url']);
    }
  });
});
