// REQ-1504 (portal part): a HOST, Svix URL, or token that the portal can never use stops the start
// with one line that names the variable and never holds the value (ADR-0043).

import { spawn } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPortalSettings } from '../../src/settings.js';
import { certificateFiles } from './certificates.js';

const PORTAL_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';
const URL_MESSAGE = 'SVIX_SERVER_URL must be an absolute http or https URL with no user part, query, or fragment.';
const START_TIMEOUT_MS = 30_000;

function env(extra: Record<string, string> = {}): Record<string, string> {
  return {
    SVIX_SERVER_URL: 'http://127.0.0.1:8071',
    SVIX_AUTH_TOKEN: 'svix-token-for-tests',
    PORTAL_OPERATOR_TOKEN: 'operator-test-token-0123456789abcdef',
    ...extra,
  };
}

function messageOf(extra: Record<string, string>): string {
  try {
    loadPortalSettings(env(extra));
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('the settings loaded');
}

/** Starts `src/server.ts` with only the given settings and resolves when the process exits. */
function startServer(extra: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, ['src/server.ts'], {
      cwd: PORTAL_ROOT,
      env: { PATH: process.env['PATH'] ?? '', ...env(extra) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    // A start that never fails would hang the test, so the child gets 20 s.
    const timer = setTimeout(() => child.kill('SIGKILL'), 20_000);
    child.on('error', reject);
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
}

describe('req-1504-settings-that-can-work: HOST', () => {
  it.each(['user:pw-marker@127.0.0.1', 'http://pw-marker', 'pw-marker/path', 'pw marker', '[::1]', 'pw-marker:80', ' 127.0.0.1'])(
    'AC-1: refuses %s with the fixed message',
    (host) => {
      expect(messageOf({ HOST: host })).toBe(HOST_MESSAGE);
    },
  );

  it('AC-1: keeps an IP address, a host name, and the loopback default', () => {
    for (const host of ['0.0.0.0', '::', '::1', 'localhost', 'my_host', 'portal', 'portal.example.test']) {
      expect(loadPortalSettings(env({ HOST: host })).host).toBe(host);
    }
    expect(loadPortalSettings(env()).host).toBe('127.0.0.1');
    expect(loadPortalSettings(env({ HOST: '' })).host).toBe('127.0.0.1');
  });

  it(
    'AC-1: a bad HOST stops the start with that line alone',
    async () => {
      const { code, output } = await startServer({ PORT: '3999', HOST: 'user:pw-marker@127.0.0.1' });
      expect(code).toBe(1);
      expect(output.trim()).toBe(HOST_MESSAGE);
    },
    START_TIMEOUT_MS,
  );

  it(
    'AC-1: a HOST that does not resolve exits 1 and never shows its value',
    async () => {
      const { code, output } = await startServer({ PORT: '3999', HOST: 'host-marker.invalid', ...certificateFiles() });
      expect(code).toBe(1);
      expect(output.trim()).toMatch(/^Partner portal failed to start: getaddrinfo E[A-Z_]+$/);
      expect(output).not.toContain('host-marker');
    },
    START_TIMEOUT_MS,
  );

  it(
    'AC-1: a port in use exits 1 with the call and code',
    async () => {
      const holder = createServer();
      await new Promise<void>((resolve) => holder.listen(0, '127.0.0.1', resolve));
      try {
        const { code, output } = await startServer({ PORT: String((holder.address() as AddressInfo).port) });
        expect(code).toBe(1);
        expect(output.trim()).toBe('Partner portal failed to start: listen EADDRINUSE');
      } finally {
        await new Promise<void>((resolve) => holder.close(() => resolve()));
      }
    },
    START_TIMEOUT_MS,
  );
});

describe('req-1504-settings-that-can-work: SVIX_SERVER_URL', () => {
  it.each([
    ['a user part', 'http://url-marker:pw@127.0.0.1:8071'],
    ['a user name only', 'http://url-marker@127.0.0.1:8071'],
    ['a query', 'http://127.0.0.1:8071?x=url-marker'],
    ['an empty query', 'http://url-marker.test:8071/?'],
    ['a fragment', 'http://127.0.0.1:8071/#url-marker'],
    ['an empty fragment', 'http://url-marker.test/#'],
  ])('AC-2: refuses %s and holds no part of the value', (_label, url) => {
    const message = messageOf({ SVIX_SERVER_URL: url });
    expect(message).toBe(URL_MESSAGE);
    expect(message).not.toContain('url-marker');
  });

  it.each(['http://127.0.0.1:8071', 'http://127.0.0.1:8071/', 'https://svix.example.test/base/path', 'https://svix.example.test/a@b'])(
    'AC-2: keeps %s',
    (url) => {
      expect(loadPortalSettings(env({ SVIX_SERVER_URL: url })).svixServerUrl).toBe(url);
    },
  );
});

describe('req-1504-settings-that-can-work: outer space (S-005)', () => {
  it.each([' ', '\n', '\r\n', '\t'])('AC-2 and AC-3: drops %j around the Svix URL and token', (space) => {
    const url = 'http://127.0.0.1:8071';
    const settings = loadPortalSettings(env({ SVIX_SERVER_URL: `${space}${url}${space}`, SVIX_AUTH_TOKEN: `token${space}` }));
    expect(settings.svixServerUrl).toBe(url);
    expect(settings.svixAuthToken).toBe('token');
  });

  it('AC-3: a token of spaces only stops the start', () => {
    expect(messageOf({ SVIX_AUTH_TOKEN: ' \n' })).toBe('SVIX_AUTH_TOKEN must hold visible ASCII characters only, with no space.');
  });
});

describe('req-1504-settings-that-can-work: tokens', () => {
  const cases = ['PORTAL_OPERATOR_TOKEN', 'SVIX_AUTH_TOKEN'].flatMap((name) => [
    [name, 'an inner space', `token-marker ${'x'.repeat(32)}`],
    [name, 'an inner line break', `token-marker\n${'x'.repeat(32)}`],
    [name, 'a letter outside ASCII', `token-marker${'\u00e9'.repeat(32)}`],
    [name, 'a delete character', `token-marker${'x'.repeat(32)}\u007f`],
  ]);

  it.each(cases)('AC-3: %s refuses %s and holds no part of the value', (name, _label, value) => {
    expect(messageOf({ [name as string]: value as string })).toBe(`${name} must hold visible ASCII characters only, with no space.`);
  });

  it('AC-3: PORTAL_OPERATOR_TOKEN refuses a final line break, since no request can match it', () => {
    expect(messageOf({ PORTAL_OPERATOR_TOKEN: `token-marker${'x'.repeat(32)}\n` })).toBe(
      'PORTAL_OPERATOR_TOKEN must hold visible ASCII characters only, with no space.',
    );
  });

  it('AC-3: the missing and length checks still run first', () => {
    expect(messageOf({ PORTAL_OPERATOR_TOKEN: 'too short' })).toBe('PORTAL_OPERATOR_TOKEN must hold at least 32 characters.');
    expect(messageOf({ SVIX_AUTH_TOKEN: '' })).toBe('SVIX_AUTH_TOKEN is not set. The portal needs it to start.');
  });

  it('AC-3: every visible ASCII character passes', () => {
    const token = Array.from({ length: 94 }, (_, index) => String.fromCharCode(0x21 + index)).join('');
    const settings = loadPortalSettings(env({ PORTAL_OPERATOR_TOKEN: token, SVIX_AUTH_TOKEN: token }));
    expect([settings.operatorToken, settings.svixAuthToken]).toEqual([token, token]);
  });
});
