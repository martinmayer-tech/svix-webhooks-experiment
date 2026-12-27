// REQ-1504 (BFF part): a HOST or read token that the BFF can never use stops the start, and the
// error never holds the value (ADR-0043).

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN } from './support.js';
import { certificateFiles } from './certificates.js';

const COMPONENT_DIR = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';
const TOKEN_MESSAGE = 'RECEIVER_READ_TOKEN must hold visible ASCII characters only, with no space.';

function env(changes: Record<string, string>): Record<string, string> {
  return { RECEIVER_URL: 'http://127.0.0.1:3300', RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN, ...changes };
}

function thrownMessage(changes: Record<string, string>): string {
  try {
    loadSettings(env(changes));
  } catch (error) {
    return (error as Error).message;
  }
  return 'no error';
}

/** Starts `src/server.ts` with only the given settings and resolves when the process exits. */
function startExit(changes: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, ['src/server.ts'], {
      cwd: COMPONENT_DIR,
      env: { PATH: process.env['PATH'] ?? '', ...env(changes) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks: string[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk.toString()));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('The BFF did not exit within 20 s.'));
    }, 20_000);
    child.once('error', reject);
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({ code, output: chunks.join('') });
    });
  });
}

describe('REQ-1504 AC-1: a bad HOST never shows its value', () => {
  it.each(['user:pw-marker@127.0.0.1', 'http://127.0.0.1', '127.0.0.1:3400', ' 127.0.0.1', '127.0.0.1\n', '-a.test'])(
    'refuses %j with the fixed message',
    (host) => {
      expect(thrownMessage({ HOST: host })).toBe(HOST_MESSAGE);
    },
  );

  it.each(['0.0.0.0', '::1', '::', 'localhost', 'my_host', 'bff.internal'])('loads %s as given', (host) => {
    expect(loadSettings(env({ HOST: host })).host).toBe(host);
  });

  it('binds loopback for an empty HOST', () => {
    expect(loadSettings(env({ HOST: '' })).host).toBe('127.0.0.1');
  });

  it('exits 1 with one line that names the variable only', async () => {
    const { code, output } = await startExit({ PORT: '5291', HOST: 'user:pw-marker@127.0.0.1' });

    expect(code).toBe(1);
    expect(output).toBe(`${HOST_MESSAGE}\n`);
  }, 25_000);

  it('exits 1 on a listen fault with the call and code only', async () => {
    const { code, output } = await startExit({ PORT: '5292', HOST: 'host-marker.invalid', ...certificateFiles() });

    expect(code).toBe(1);
    expect(output).toMatch(/^Partner BFF failed to start: getaddrinfo E[A-Z_]+\n$/);
    expect(output).not.toContain('host-marker');
  }, 25_000);
});

describe('REQ-1504 AC-3: a read token that no header carries stops the start', () => {
  it.each([
    ['an inner space', 'read token-marker-0123456789-0123456789'],
    ['an inner line break', 'read\ntoken-marker-0123456789-0123456789'],
    ['a Latin-1 letter', 'é-token-marker-0123456789-0123456789'],
    ['a letter outside Latin-1', '€-token-marker-0123456789-0123456789'],
    ['a DEL byte', '\u007f-token-marker-0123456789-0123456789'],
  ])('refuses %s', (_label, token) => {
    expect(thrownMessage({ RECEIVER_READ_TOKEN: token })).toBe(TOKEN_MESSAGE);
  });

  it.each([' ', '\n', '\r\n', '\t'])('drops a final %j, as fetch does (S-005)', (space) => {
    const token = 'token-marker-0123456789-0123456789-0';
    expect(loadSettings(env({ RECEIVER_READ_TOKEN: `${token}${space}` })).receiverReadToken).toBe(token);
  });

  it('checks the length first, and outer space does not count', () => {
    expect(thrownMessage({ RECEIVER_READ_TOKEN: `short${' '.repeat(40)}` })).toBe('RECEIVER_READ_TOKEN must hold at least 32 characters.');
    expect(thrownMessage({ RECEIVER_READ_TOKEN: 'a b' })).toBe('RECEIVER_READ_TOKEN must hold at least 32 characters.');
  });

  it('loads each visible ASCII character', () => {
    const token = Array.from({ length: 94 }, (_, index) => String.fromCharCode(33 + index)).join('');

    expect(loadSettings(env({ RECEIVER_READ_TOKEN: token })).receiverReadToken).toBe(token);
  });
});
