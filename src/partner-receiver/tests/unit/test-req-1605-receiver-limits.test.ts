// REQ-1605: the receiver limits wrong read tokens per address, and never a delivery (ADR-0045).
import { randomBytes } from 'node:crypto';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

const SECRET = `whsec_${randomBytes(24).toString('base64')}`;
const READ_TOKEN = randomBytes(24).toString('base64url');
const EVENT = JSON.stringify({
  id: 'c0a8012e-7b1d-4c3a-9f00-0123456789ab',
  type: 'category.deleted',
  occurredAt: '2026-12-27T00:00:00.000Z',
  data: { id: 'c0a8012e-7b1d-4c3a-9f00-0123456789ac' },
});

let app: ReturnType<typeof buildApp> | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

function build() {
  const receiver = buildApp({
    settings: loadSettings({ RECEIVER_SIGNING_SECRET: SECRET, RECEIVER_AUTH_TYPE: 'none', RECEIVER_READ_TOKEN: READ_TOKEN }),
  });
  app = receiver;
  return {
    read: (token: string, remoteAddress = '203.0.113.1', url = '/v1/events') =>
      receiver.inject({ url, remoteAddress, headers: { authorization: `Bearer ${token}` } }),
    deliver: (id: string, signed = true) => {
      const at = new Date();
      return receiver.inject({
        method: 'POST',
        url: '/webhooks',
        remoteAddress: '203.0.113.1',
        headers: {
          'content-type': 'application/json',
          'svix-id': id,
          'svix-timestamp': String(Math.floor(at.getTime() / 1000)),
          'svix-signature': signed ? new Webhook(SECRET).sign(id, at, EVENT) : 'v1,AAAA',
        },
        payload: EVENT,
      });
    },
  };
}

describe('test-req-1605-receiver-limits', () => {
  it('AC-1: after 20 wrong read tokens the right one gets 429, on both read routes', async () => {
    const { read } = build();
    for (let i = 0; i < 20; i += 1) expect((await read(`guess${i}`)).statusCode).toBe(401);
    for (const url of ['/v1/events', '/v1/events/msg_1']) {
      const refused = await read(READ_TOKEN, '203.0.113.1', url);
      expect(refused.statusCode).toBe(429);
      expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
      expect(refused.json()).toEqual({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } });
    }
    expect((await read(READ_TOKEN, '203.0.113.2')).statusCode).toBe(200);
  });

  // A web page on any site can make a browser send a request with no credential, so none may count (0000058 S-001).
  it('AC-1: reads with no token get 401 and never block the right one', async () => {
    const { read } = build();
    for (let i = 0; i < 40; i += 1) {
      const reply = await app?.inject({ url: '/v1/events', remoteAddress: '203.0.113.1' });
      expect(reply?.statusCode).toBe(401);
    }
    expect((await read(READ_TOKEN)).statusCode).toBe(200);
  });

  it('AC-2: bad signatures and wrong read tokens never block a real delivery from the same address', async () => {
    const { read, deliver } = build();
    for (let i = 0; i < 50; i += 1) expect((await deliver(`bad_${i}`, false)).statusCode).toBe(401);
    expect((await read(READ_TOKEN)).statusCode).toBe(200);
    for (let i = 0; i < 20; i += 1) await read('guess');
    const statuses = new Set<number>();
    for (let i = 0; i < 700; i += 1) statuses.add((await deliver(`msg_${i}`)).statusCode);
    expect([...statuses]).toEqual([204]);
  });
});
