// REQ-1303: the receiver refuses a signing secret with a bad base64 body at start-up, and answers
// 400 for a signed delivery whose svix-timestamp breaks ^[0-9]{1,12}$. ADR-0037 places the
// timestamp check after the signature check and before the svix-id pattern check.

import { randomBytes, randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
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
  logs: () => string;
}

const SECRET_MESSAGE = 'RECEIVER_SIGNING_SECRET must be whsec_ followed by a base64 key.';
const apps: FastifyInstance[] = [];

function newSecret(): string {
  return `whsec_${randomBytes(24).toString('base64')}`;
}

function newReceiver(): Receiver {
  const secret = newSecret();
  const readToken = randomBytes(24).toString('base64url');
  const chunks: string[] = [];
  const logger = new Writable({
    write(chunk: Buffer, _encoding, done) {
      chunks.push(chunk.toString('utf8'));
      done();
    },
  });
  const settings = loadSettings({
    RECEIVER_SIGNING_SECRET: secret,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: readToken,
  });
  const app = buildApp({ settings, logger });
  apps.push(app);
  return { app, secret, readToken, logs: () => chunks.join('') };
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

/** Svix signs for the current second; `stamp` rewrites the header from that second. */
function signedHeaders(secret: string, msgId: string, body: string, stamp = (n: string) => n): Record<string, string> {
  const at = new Date();
  return {
    'content-type': 'application/json',
    'svix-id': msgId,
    'svix-timestamp': stamp(String(Math.floor(at.getTime() / 1000))),
    'svix-signature': new Webhook(secret).sign(msgId, at, body),
  };
}

function deliver(app: FastifyInstance, headers: Record<string, string>, body: string) {
  return app.inject({ method: 'POST', url: '/webhooks', headers, payload: body });
}

async function storedIds(receiver: Receiver): Promise<string[]> {
  const list = await receiver.app.inject({
    method: 'GET',
    url: '/v1/events',
    headers: { authorization: `Bearer ${receiver.readToken}` },
  });
  return list.json<ListBody>().data.map((event) => event.id);
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('req-1303-receiver-input-checks: AC-1 a bad secret body stops the start', () => {
  for (const bad of ['whsec_', 'whsec_!!!!', 'whsec_AA']) {
    it(`AC-1: refuses ${JSON.stringify(bad)} with the fixed message and no echo`, () => {
      const env = {
        RECEIVER_SIGNING_SECRET: bad,
        RECEIVER_AUTH_TYPE: 'none',
        RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
      };

      let message = '';
      try {
        loadSettings(env);
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toBe(SECRET_MESSAGE);
      expect(message).not.toContain('!');
      expect(message).not.toContain('AA');
      expect(message).not.toMatch(/padding|Unknown letter|empty|Allowed/i);
    });
  }

  // Svix issues 24-byte keys, and every fixture uses one. A shorter key is open to a guess (S-007).
  for (const [label, bad] of [
    ['a 1-byte key', 'whsec_AA=='],
    ['another 1-byte key', 'whsec_AQ=='],
    ['a 3-byte key', 'whsec_AAAA'],
    ['a 23-byte key', `whsec_${Buffer.alloc(23, 0x41).toString('base64')}`],
  ] as const) {
    it(`AC-1: refuses ${label} with the fixed message and no echo`, () => {
      let message = '';
      try {
        loadSettings({
          RECEIVER_SIGNING_SECRET: bad,
          RECEIVER_AUTH_TYPE: 'none',
          RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
        });
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message).toBe(SECRET_MESSAGE);
      expect(message).not.toContain(bad.slice('whsec_'.length));
    });
  }

  it('AC-1: accepts a whsec_ secret with a 24-byte base64 key', () => {
    const secret = `whsec_${Buffer.alloc(24, 0x41).toString('base64')}`;
    const settings = loadSettings({
      RECEIVER_SIGNING_SECRET: secret,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
    });

    expect(settings.signingSecret).toBe(secret);
  });
});

describe('req-1303-receiver-input-checks: AC-2 a signed odd timestamp gets 400', () => {
  const forms: [string, (n: string) => string][] = [
    ['+N', (n) => `+${n}`],
    ['Nabc', (n) => `${n}abc`],
    ['N.9', (n) => `${n}.9`],
  ];

  for (const [label, stamp] of forms) {
    it(`AC-2: answers 400 VALIDATION_ERROR for ${label}, stores nothing, and echoes nothing`, async () => {
      const receiver = newReceiver();
      const body = payload();
      const headers = signedHeaders(receiver.secret, `msg_${randomUUID().replaceAll('-', '')}`, body, stamp);
      const raw = headers['svix-timestamp'];

      const reply = await deliver(receiver.app, headers, body);

      expect(reply.statusCode).toBe(400);
      const error = reply.json<ErrorBody>().error;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details).toEqual([{ field: 'svix-timestamp', message: 'must match ^[0-9]{1,12}$' }]);
      expect(reply.body).not.toContain(raw);
      expect(receiver.logs()).not.toContain(raw);
      expect(await storedIds(receiver)).toEqual([]);
    });
  }

  it('AC-2: checks the timestamp before the svix-id pattern', async () => {
    const receiver = newReceiver();
    const body = payload();

    const reply = await deliver(receiver.app, signedHeaders(receiver.secret, 'msg.dot', body, (n) => `${n}abc`), body);

    expect(reply.statusCode).toBe(400);
    expect(reply.json<ErrorBody>().error.details?.map((detail) => detail.field)).toEqual(['svix-timestamp']);
  });
});

describe('req-1303-receiver-input-checks: AC-3 the check order holds', () => {
  it('AC-3: answers 401 for Nabc with a wrong signature, and 204 for plain digits with a good one', async () => {
    const receiver = newReceiver();
    const body = payload();

    const wrong = await deliver(receiver.app, signedHeaders(newSecret(), 'msg_wrong', body, (n) => `${n}abc`), body);
    const good = await deliver(receiver.app, signedHeaders(receiver.secret, 'msg_good', body), body);

    expect(wrong.statusCode).toBe(401);
    expect(wrong.json<ErrorBody>().error.code).toBe('UNAUTHORIZED');
    expect(good.statusCode).toBe(204);
    expect(await storedIds(receiver)).toEqual(['msg_good']);
  });

  it('AC-3: answers 401 for an unsigned delivery with an odd timestamp', async () => {
    const receiver = newReceiver();
    const body = payload();
    const headers = { 'content-type': 'application/json', 'svix-id': 'msg_unsigned', 'svix-timestamp': '+1' };

    const reply = await deliver(receiver.app, headers, body);

    expect(reply.statusCode).toBe(401);
  });
});
