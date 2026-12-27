// REQ-1702: the BFF serves only the host names on its allowlist, and checks its new settings (ADR-0046).
import { spawnSync } from 'node:child_process';
import { connect, type AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const ENV = {
  RECEIVER_URL: 'https://receiver.test:3300',
  RECEIVER_READ_TOKEN: READ_TOKEN,
  BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
};
const ROOT = fileURLToPath(new URL('../..', import.meta.url));

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

function start(env: Record<string, string> = {}) {
  const calls: string[] = [];
  const bff = buildApp({
    settings: loadSettings({ ...ENV, ...env }),
    logger: false,
    fetch: async (input) => {
      calls.push(String(input));
      return new Response('{}', { status: 500 });
    },
  });
  app = bff;
  const status = async (host: string, url = '/v1/summary') =>
    (await bff.inject({ url, headers: { host, authorization: `Bearer ${SIGN_IN_TOKEN}` } })).statusCode;
  return { bff, calls, status };
}

describe('test-req-1702-host-allowlist', () => {
  it('AC-1: a foreign host gets 421 with no receiver call and no echo, on every route but /health', async () => {
    const { bff, calls, status } = start();
    const foreign = [
      'evil.example',
      'evil.example:3400',
      'localhost.evil.example',
      'evil-localhost',
      'localhost.',
      '127.0.0.1.evil.example',
      '127.0.0.2',
      '[::2]:3400',
      'localhost@evil.example',
      'evil.example@localhost',
      'evil.example/@localhost',
      'localhost:3400:1',
      'localhost:x',
      '::1',
      'localhost, evil.example',
      ' ',
    ];
    for (const host of foreign) expect(await status(host), JSON.stringify(host)).toBe(421);
    expect(await status('evil.example', '/openapi.yaml')).toBe(421);
    expect(await status('evil.example', '/v1/unknown')).toBe(421);
    expect(await status('evil.example', '/health')).toBe(200);
    const reply = await bff.inject({ url: '/v1/summary', headers: { host: 'evil.example' } });
    expect(reply.json()).toEqual({
      error: { code: 'MISDIRECTED_REQUEST', message: 'This service does not serve the requested host.' },
    });
    expect(calls).toEqual([]);
  });

  it('AC-1: two Host headers get 400, whichever comes first', async () => {
    const { bff, calls } = start();
    await bff.listen({ port: 0, host: '127.0.0.1' });
    const { port } = bff.server.address() as AddressInfo;
    for (const [first, second] of [['localhost', 'evil.example'], ['evil.example', 'localhost'], ['localhost', 'localhost']]) {
      const socket = connect(port, '127.0.0.1');
      socket.write(
        `GET /v1/summary HTTP/1.1\r\nHost: ${first}\r\nHost: ${second}\r\nAuthorization: Bearer ${SIGN_IN_TOKEN}\r\nConnection: close\r\n\r\n`,
      );
      expect(await text(socket), `${first}, ${second}`).toMatch(/^HTTP\/1\.1 400 [^]*"VALIDATION_ERROR"/);
    }
    expect(calls).toEqual([]);
  });

  it('AC-2: the loopback names, HOST, and BFF_ALLOWED_HOSTS work on any port and in any letter case', async () => {
    const { status } = start({ HOST: '10.0.0.5', BFF_ALLOWED_HOSTS: 'bff.partner.test, [2001:DB8::1]' });
    const accepted = [
      'localhost',
      'LocalHost:3400',
      '127.0.0.1:3400',
      '[::1]:3400',
      '10.0.0.5:3400',
      'bff.partner.test',
      'BFF.Partner.Test:443',
      '[2001:db8:0:0::1]:3400',
    ];
    for (const host of accepted) expect(await status(host), host).toBe(502);
  });

  it('AC-2: a HOST that means every address adds no name', async () => {
    for (const [host, name] of [['0.0.0.0', '0.0.0.0'], ['::', '[::]']] as const) {
      expect(await start({ HOST: host }).status(name)).toBe(421);
      await app?.close();
    }
  });

  const BAD = [
    ['a missing token', { BFF_SIGN_IN_TOKEN: '' }, 'BFF_SIGN_IN_TOKEN is not set. The BFF needs it to start.'],
    ['a short token', { BFF_SIGN_IN_TOKEN: 'short-token-sentinel' }, 'BFF_SIGN_IN_TOKEN must hold at least 32 characters.'],
    ['a token with a space', { BFF_SIGN_IN_TOKEN: `sentinel ${'x'.repeat(32)}` }, 'BFF_SIGN_IN_TOKEN must hold visible ASCII characters only, with no space.'],
    ['the read token', { BFF_SIGN_IN_TOKEN: READ_TOKEN }, 'BFF_SIGN_IN_TOKEN must differ from RECEIVER_READ_TOKEN.'],
    ...['http://sentinel.test', 'sentinel.test:3400', 'a.test,,sentinel.test', '*.sentinel.test', 'sentinel test', '::1'].map(
      (value) => [`hosts ${value}`, { BFF_ALLOWED_HOSTS: value }, 'BFF_ALLOWED_HOSTS must be host names split by commas, with no scheme or port.'] as const,
    ),
  ] as const;

  it.each(BAD)('AC-3: %s stops the start with a line that holds no value', (_name, env, message) => {
    expect(() => loadSettings({ ...ENV, ...env })).toThrow(new Error(message));
    expect(message).not.toContain('sentinel');
  });

  it('AC-3: the process exits 1 with the line', () => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: ROOT,
      env: { PATH: process.env['PATH'], ...ENV, BFF_SIGN_IN_TOKEN: '', PORT: '1' },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('BFF_SIGN_IN_TOKEN is not set.');
  }, 20_000);
});
