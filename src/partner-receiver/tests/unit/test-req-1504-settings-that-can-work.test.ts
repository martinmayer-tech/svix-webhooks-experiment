// REQ-1504 receiver part: a HOST or an auth value that no request can match stops the start with one
// line that names the variable and never holds the value (ADR-0043). Each accepted value is proved
// with a real request over a socket.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { certificateFiles } from './certificates.js';

type Env = Record<string, string>;

const RECEIVER_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';
const SIGNING_SECRET = `whsec_${randomBytes(24).toString('base64')}`;
const VISIBLE_ASCII = Array.from({ length: 94 }, (_, index) => String.fromCharCode(33 + index)).join('');

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function envWith(overrides: Env): Env {
  return {
    RECEIVER_SIGNING_SECRET: SIGNING_SECRET,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
    ...overrides,
  };
}

/** Returns the message that loading throws, or 'loaded' when it does not throw. */
function loadMessage(overrides: Env): string {
  try {
    loadSettings(envWith(overrides));
    return 'loaded';
  } catch (error) {
    return (error as Error).message;
  }
}

/** Sends one request over a real socket, so Node applies its own header rules. */
async function statusOverSocket(env: Env, method: string, path: string, headers: Env, body = ''): Promise<number> {
  const app = buildApp({ settings: loadSettings(env) });
  apps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = app.server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    const request = httpRequest({ port, host: '127.0.0.1', method, path, headers, agent: false }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });
    request.on('error', reject);
    request.end(body);
  });
}

/** Sends a signed delivery with a bad payload: 400 means that the auth value matched, 401 that it did not. */
function deliveryStatus(overrides: Env, authHeaders: Env): Promise<number> {
  const body = '{}';
  const sentAt = new Date();
  return statusOverSocket(
    envWith(overrides),
    'POST',
    '/webhooks',
    {
      'content-type': 'application/json',
      'svix-id': 'msg_1504',
      'svix-timestamp': String(Math.floor(sentAt.getTime() / 1000)),
      'svix-signature': new Webhook(SIGNING_SECRET).sign('msg_1504', sentAt, body),
      ...authHeaders,
    },
    body,
  );
}

const basicHeader = (username: string, password: string): Env => ({
  authorization: `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`,
});

describe('req-1504-settings-that-can-work: AC-1 HOST', () => {
  it.each(['user:pw-marker@127.0.0.1', 'http://pw-marker', 'pw-marker host', '127.0.0.1:3300', '-pw-marker', 'pw-marker-'])(
    'refuses %s with the fixed message',
    (host) => {
      expect(loadMessage({ HOST: host })).toBe(HOST_MESSAGE);
    },
  );

  it.each(['127.0.0.1', '0.0.0.0', '::1', '::', 'localhost', 'my_host', 'receiver-1.internal.example'])('accepts %s', (host) => {
    expect(loadSettings(envWith({ HOST: host })).host).toBe(host);
  });

  it('binds loopback for an empty HOST', () => {
    expect(loadSettings(envWith({ HOST: '' })).host).toBe('127.0.0.1');
  });

  it.each([
    ['a host that does not resolve', 'host-marker.invalid', /^Partner receiver failed to start: getaddrinfo E[A-Z_]+$/],
    ['a HOST with a user part', 'user:host-marker@127.0.0.1', /^HOST must be an IP address or a host name\.$/],
  ])('exits 1 with one line that holds no value for %s', (_label, host, line) => {
    const result = spawnSync(TSX_BIN, ['src/server.ts'], {
      cwd: RECEIVER_ROOT,
      env: { PATH: process.env['PATH'] ?? '', ...envWith({ HOST: host, PORT: '3399', ...certificateFiles() }) },
      encoding: 'utf8',
      timeout: 20_000,
    });

    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).not.toContain('host-marker');
    expect(result.stderr.trim()).toMatch(line);
  }, 25_000);
});

const PAD = 'v'.repeat(32);
const TOKEN_FAULTS: [string, string][] = [
  ['an inner space', `marker ${PAD}`],
  ['an outer space', `marker${PAD} `],
  ['a tab', `marker\t${PAD}`],
  ['a line break', `marker\n${PAD}`],
  ['a final line break', `marker${PAD}\n`],
  ['a letter outside ASCII', `markeré${PAD}`],
  ['a character outside Latin-1', `marker€${PAD}`],
];

describe('req-1504-settings-that-can-work: AC-3 the Bearer tokens', () => {
  const tokenMessage = (name: string) => `${name} must hold visible ASCII characters only, with no space.`;

  it.each(TOKEN_FAULTS)('refuses a read token with %s', (_label, token) => {
    expect(loadMessage({ RECEIVER_READ_TOKEN: token })).toBe(tokenMessage('RECEIVER_READ_TOKEN'));
  });

  it.each(TOKEN_FAULTS)('refuses a delivery token with %s', (_label, token) => {
    expect(loadMessage({ RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token })).toBe(
      tokenMessage('RECEIVER_AUTH_TOKEN'),
    );
  });

  it('names the length first for a short read token with a space', () => {
    expect(loadMessage({ RECEIVER_READ_TOKEN: 'a b' })).toBe('RECEIVER_READ_TOKEN must hold at least 32 characters.');
  });

  it('accepts every visible ASCII character in a read token, and a request matches it', async () => {
    const env = envWith({ RECEIVER_READ_TOKEN: VISIBLE_ASCII });
    expect(await statusOverSocket(env, 'GET', '/v1/events', { authorization: `Bearer ${VISIBLE_ASCII}` })).toBe(200);
  });

  it.each(['!', VISIBLE_ASCII])('accepts the delivery token %s, and a delivery matches it', async (token) => {
    const settings = { RECEIVER_AUTH_TYPE: 'bearer', RECEIVER_AUTH_TOKEN: token };
    expect(await deliveryStatus(settings, { authorization: `Bearer ${token}` })).toBe(400);
  });
});

describe('req-1504-settings-that-can-work: AC-3 the API key', () => {
  const KEY_MESSAGE = 'RECEIVER_API_KEY must hold visible ASCII characters only, with no space at either end.';

  it.each([
    ['a first space', ' marker'],
    ['a final space', 'marker '],
    ['a final tab', 'marker\t'],
    ['only a space', ' '],
    ['a line break', 'marker\nkey'],
    ['a final line break', 'marker\n'],
    ['a letter outside ASCII', 'markeré'],
    ['a character outside Latin-1', 'marker€'],
  ])('refuses a key with %s', (_label, key) => {
    expect(loadMessage({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: key })).toBe(KEY_MESSAGE);
  });

  it.each(['~', VISIBLE_ASCII, 'key with inner  spaces'])('accepts the key %s, and a delivery matches it', async (key) => {
    expect(await deliveryStatus({ RECEIVER_AUTH_TYPE: 'apiKey', RECEIVER_API_KEY: key }, { 'x-api-key': key })).toBe(400);
  });
});

describe('req-1504-settings-that-can-work: AC-3 the Basic pair', () => {
  const basic = (username: string, password: string): Env => ({
    RECEIVER_AUTH_TYPE: 'basic',
    RECEIVER_BASIC_USERNAME: username,
    RECEIVER_BASIC_PASSWORD: password,
  });

  it.each(['marker:name', ':marker', 'marker:'])('refuses the user name %s, since a colon ends the name', (username) => {
    expect(loadMessage(basic(username, 'marker-pass'))).toBe('RECEIVER_BASIC_USERNAME must hold no colon.');
  });

  // The pair travels as base64 of UTF-8, so a header carries each of these.
  it.each([
    ['a password with a colon', 'partner', 'pa:ss:'],
    ['a password with spaces', 'partner', ' pass phrase '],
    ['a password outside ASCII', 'partner', 'pässwörd€'],
    ['a user name with a space', 'partner one', 'pass'],
    ['a user name outside ASCII', 'pärtner', 'pass'],
    ['every visible character', VISIBLE_ASCII.replace(':', ''), VISIBLE_ASCII],
  ])('accepts %s, and a delivery matches it', async (_label, username, password) => {
    expect(await deliveryStatus(basic(username, password), basicHeader(username, password))).toBe(400);
    expect(await deliveryStatus(basic(username, password), basicHeader(username, `${password}x`))).toBe(401);
  });
});

describe('req-1504-settings-that-can-work: AC-3 an auth value that the auth type does not use', () => {
  it('loads, since nothing reads it', () => {
    expect(loadMessage({ RECEIVER_AUTH_TYPE: 'none', RECEIVER_AUTH_TOKEN: 'a b', RECEIVER_BASIC_USERNAME: 'a:b' })).toBe(
      'loaded',
    );
  });
});
