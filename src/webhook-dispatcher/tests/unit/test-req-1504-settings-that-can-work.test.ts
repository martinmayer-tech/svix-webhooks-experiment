// REQ-1504: a HOST, Svix URL, or token that the dispatcher can never use stops the start with one
// line that never holds the value (ADR-0043).
//
// ../../src/settings.js
//   loadDispatcherSettings(env: NodeJS.ProcessEnv): DispatcherSettings

import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { loadDispatcherSettings } from '../../src/settings.js';
import { certificateFiles } from './certificates.js';

const DISPATCHER_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';
const URL_MESSAGE =
  'SVIX_SERVER_URL must be an absolute http or https URL with no user part, query, or fragment.';
const TOKEN_MESSAGE = 'SVIX_AUTH_TOKEN must hold visible ASCII characters only, with no space.';

const BASE_ENV = {
  // Not credentials. A start that gets as far as SQS signs with this pair.
  AWS_ACCESS_KEY_ID: 'test',
  AWS_SECRET_ACCESS_KEY: 'test',
  AWS_REGION: 'eu-west-2',
  SQS_ENDPOINT: 'http://127.0.0.1:9',
  SQS_QUEUE_URL: 'http://127.0.0.1:9/000000000000/q',
  SVIX_SERVER_URL: 'http://127.0.0.1:8071',
  SVIX_AUTH_TOKEN: 'testsk_not_a_secret',
};

let svix: Server | undefined;

afterEach(async () => {
  svix?.closeAllConnections();
  await new Promise<void>((resolve) => (svix ? svix.close(() => resolve()) : resolve()));
  svix = undefined;
});

/** Returns the message that loading throws, or undefined when the settings load. */
function loadError(env: Record<string, string>): string | undefined {
  try {
    loadDispatcherSettings({ ...BASE_ENV, ...env });
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
}

/** Starts `src/server.ts` with only the given settings and resolves when the process exits. */
function startServer(env: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: DISPATCHER_ROOT,
      env: { PATH: process.env['PATH'] ?? '', ...BASE_ENV, ...env },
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

/** A Svix stand-in that accepts each event type, so the start reaches the listen call. */
async function svixStandIn(): Promise<string> {
  const server = createServer((request, response) => {
    request.resume();
    request.on('end', () => {
      const now = '2026-12-12T03:00:00.000Z';
      response.writeHead(201, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ name: 'x', description: 'x', createdAt: now, updatedAt: now, deprecated: false }));
    });
  });
  svix = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe('req-1504-settings-that-can-work: AC-1 HOST', () => {
  it('req-1504-settings-that-can-work: AC-1 a HOST that is no address and no name throws the fixed message', () => {
    for (const host of ['user:pw-marker@127.0.0.1', 'http://pw-marker', 'pw-marker/path', 'pw marker', '[::1]', 'pw-marker:80']) {
      expect(loadError({ HOST: host }), host).toBe(HOST_MESSAGE);
    }
  });

  it('req-1504-settings-that-can-work: AC-1 an address, a name, and an empty HOST load', () => {
    for (const host of ['0.0.0.0', '::', '::1', 'localhost', 'webhook-dispatcher', 'my_host', 'api.example.test']) {
      expect(loadDispatcherSettings({ ...BASE_ENV, HOST: host }).host).toBe(host);
    }
    expect(loadDispatcherSettings({ ...BASE_ENV, HOST: '' }).host).toBe('127.0.0.1');
  });

  it('req-1504-settings-that-can-work: AC-1 a start with a HOST that does not resolve exits 1 and hides it', async () => {
    const result = await startServer({ SVIX_SERVER_URL: await svixStandIn(), PORT: '3999', HOST: 'host-marker.invalid', ...certificateFiles() });

    expect(result.code, result.output).toBe(1);
    expect(result.output).toMatch(/^Dispatcher failed to start: getaddrinfo [A-Z_]+$/m);
    expect(result.output).not.toContain('host-marker');
  }, 30_000);

  it('req-1504-settings-that-can-work: AC-1 a start with a bad HOST prints the one line and exits 1', async () => {
    const result = await startServer({ HOST: 'user:pw-marker@127.0.0.1' });

    expect(result.code).toBe(1);
    expect(result.output.trim()).toBe(HOST_MESSAGE);
  }, 30_000);
});

describe('req-1504-settings-that-can-work: AC-2 SVIX_SERVER_URL', () => {
  it.each([
    ['a user and password', 'http://u-marker:p-marker@127.0.0.1:8071'],
    ['a user only', 'http://u-marker@127.0.0.1:8071'],
    ['a query', 'http://127.0.0.1:8071?x=marker'],
    ['an empty query', 'http://127.0.0.1:8071/?'],
    ['a fragment', 'http://127.0.0.1:8071/#marker'],
    ['an empty fragment', 'http://127.0.0.1:8071#'],
    ['another scheme', 'ftp://marker'],
    ['no URL', 'marker'],
  ])('req-1504-settings-that-can-work: AC-2 %s stops the load', (_label, value) => {
    expect(loadError({ SVIX_SERVER_URL: value })).toBe(URL_MESSAGE);
  });

  it('req-1504-settings-that-can-work: AC-2 a final slash and a path still load', () => {
    for (const url of ['http://127.0.0.1:8071/', 'https://svix.example.test/base/path', 'http://127.0.0.1:8071']) {
      expect(loadDispatcherSettings({ ...BASE_ENV, SVIX_SERVER_URL: url }).svixServerUrl).toBe(url);
    }
  });
});

describe('req-1504-settings-that-can-work: AC-3 SVIX_AUTH_TOKEN', () => {
  it.each([
    ['an inner space', 'tok marker'],
    ['a line break', 'tok\nmarker'],
    ['only spaces', ' \n'],
    ['a letter outside ASCII', 'tok-marké'],
  ])('req-1504-settings-that-can-work: AC-3 %s stops the load', (_label, value) => {
    expect(loadError({ SVIX_AUTH_TOKEN: value })).toBe(TOKEN_MESSAGE);
  });

  it.each([' ', '\n', '\r\n', '\t'])('req-1504-settings-that-can-work: AC-2 and AC-3 %j around the URL and token goes (S-005)', (space) => {
    const url = 'http://127.0.0.1:8071';
    const settings = loadDispatcherSettings({ ...BASE_ENV, SVIX_SERVER_URL: `${space}${url}${space}`, SVIX_AUTH_TOKEN: `token${space}` });
    expect(settings.svixServerUrl).toBe(url);
    expect(settings.svixAuthToken).toBe('token');
  });

  it('req-1504-settings-that-can-work: AC-3 a missing token keeps its message, and visible ASCII loads', () => {
    expect(loadError({ SVIX_AUTH_TOKEN: '' })).toBe('SVIX_AUTH_TOKEN is not set. The dispatcher needs it to start.');
    expect(loadDispatcherSettings({ ...BASE_ENV, SVIX_AUTH_TOKEN: '!eyJ.a-b_c~' }).svixAuthToken).toBe('!eyJ.a-b_c~');
  });
});
