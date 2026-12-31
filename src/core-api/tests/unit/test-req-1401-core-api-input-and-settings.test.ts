import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import { buildApp } from '../../src/app.js';
import { loadServerSettings } from '../../src/settings.js';
import { certificateFiles } from './certificates.js';

const CORE_API_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const CUSTOMERS = '/api/v1/customers';
const PORT_MESSAGE = 'PORT must be a whole number from 1 to 65535.';
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';

interface StartResult {
  code: number | null;
  output: string;
}

/** Starts `src/server.ts` with only the given settings and resolves when the process exits. */
function startServer(env: Record<string, string>): Promise<StartResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, ['src/server.ts'], {
      cwd: CORE_API_ROOT,
      env: { PATH: process.env['PATH'] ?? '', ...env },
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

describe('req-1401-core-api-input-and-settings: refuse unreadable text, route early, check PORT and HOST', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };
  let app: FastifyInstance;
  let events: ApiEvent[];

  beforeEach(async () => {
    events = [];
    app = await buildApp({
      apiKeys: [apiKey],
      events: { enqueue: (event) => events.push(event), close: async () => {} },
    });
  });

  afterEach(async () => {
    await app?.close();
  });

  function postCustomer(payload: Buffer | string, contentType: string) {
    return app.inject({
      method: 'POST',
      url: CUSTOMERS,
      headers: { ...headers, 'content-type': contentType },
      payload,
    });
  }

  async function customerCount(): Promise<number> {
    const response = await app.inject({ method: 'GET', url: CUSTOMERS, headers });
    return (response.json() as { pagination: { total: number } }).pagination.total;
  }

  describe('AC-1: unreadable text gets 400', () => {
    it('refuses a foreign charset and bad UTF-8 bytes, and keeps no record or event', async () => {
      const latin1 = Buffer.from('{"partnerId":"app_2test","name":"Jos\xe9","email":"latin@example.com"}', 'latin1');
      const badBytes = Buffer.concat([
        Buffer.from('{"name":"A'),
        Buffer.from([0xff, 0xfe]),
        Buffer.from('","email":"bytes@example.com"}'),
      ]);
      const utf16 = Buffer.from('{"partnerId":"app_2test","name":"A","email":"wide@example.com"}', 'utf16le');
      const cases: [Buffer, string][] = [
        [latin1, 'application/json; charset=iso-8859-1'],
        [latin1, 'application/json; charset=latin1'],
        [badBytes, 'application/json'],
        [badBytes, 'application/json; charset=utf-8'],
        [utf16, 'application/json; charset=utf-16'],
      ];
      for (const [payload, contentType] of cases) {
        const response = await postCustomer(payload, contentType);
        expect(response.statusCode, contentType).toBe(400);
        expect(response.json()).toEqual({
          error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' },
        });
      }
      expect(await customerCount()).toBe(0);
      expect(events).toEqual([]);
    });

    it('accepts UTF-8 bodies with no charset, any case of utf-8 or utf8, and a quoted value', async () => {
      const types = [
        'application/json',
        'application/json; charset=UTF-8',
        'application/json; charset=utf8',
        'application/json;charset="utf-8"',
      ];
      for (const [index, contentType] of types.entries()) {
        const body = JSON.stringify({ partnerId: 'app_2test', name: 'José', email: `ok-${index}@example.com` });
        const response = await postCustomer(Buffer.from(body, 'utf8'), contentType);
        expect(response.statusCode, contentType).toBe(201);
        expect((response.json() as { name: string }).name).toBe('José');
      }
      expect(events).toHaveLength(types.length);
    });

    it('still reads an empty JSON body as no body', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: `${CUSTOMERS}/${randomUUID()}`,
        headers: { ...headers, 'content-type': 'application/json; charset=utf-8' },
        payload: '',
      });
      expect(response.statusCode).toBe(404);
      expect((response.json() as { error: { code: string } }).error.code).toBe('NOT_FOUND');
    });
  });

  describe('AC-2: an unknown route gets 404 before the body parser', () => {
    const notFound = { error: { code: 'NOT_FOUND', message: 'No such route.' } };

    it('answers 404 for an unknown route whatever the body', async () => {
      const outside = await app.inject({
        method: 'POST',
        url: '/nope',
        headers: { 'content-type': 'application/json' },
        payload: '{bad',
      });
      expect(outside.statusCode).toBe(404);
      expect(outside.json()).toEqual(notFound);

      const inside = await app.inject({
        method: 'POST',
        url: '/api/v1/nope',
        headers: { ...headers, 'content-type': 'application/json' },
        payload: '{bad',
      });
      expect(inside.statusCode).toBe(404);
      expect(inside.json()).toEqual(notFound);

      const foreignType = await app.inject({
        method: 'PUT',
        url: CUSTOMERS,
        headers: { ...headers, 'content-type': 'foo/bar' },
        payload: 'x',
      });
      expect(foreignType.statusCode).toBe(404);
      expect(foreignType.json()).toEqual(notFound);
    });

    it('still answers 401 first for an unknown /api/v1/ path with no key', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/nope',
        headers: { 'content-type': 'application/json' },
        payload: '{bad',
      });
      expect(response.statusCode).toBe(401);
      expect((response.json() as { error: { code: string } }).error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('AC-3: settings follow the shared rules', () => {
    it('reads an unset or empty PORT as 3000 and HOST as 127.0.0.1', () => {
      expect(loadServerSettings({})).toEqual({ port: 3000, host: '127.0.0.1' });
      expect(loadServerSettings({ PORT: '', HOST: '' })).toEqual({ port: 3000, host: '127.0.0.1' });
      expect(loadServerSettings({ PORT: '1', HOST: '::1' })).toEqual({ port: 1, host: '::1' });
      expect(loadServerSettings({ PORT: '65535' })).toEqual({ port: 65535, host: '127.0.0.1' });
    });

    it('refuses a PORT that is not a whole number from 1 to 65535', () => {
      for (const port of ['0', 'abc', '65536', ' ', '-1', '0x1451', '5.2e3', '5201 ']) {
        expect(() => loadServerSettings({ PORT: port }), port).toThrow(PORT_MESSAGE);
      }
    });

    it('stops the start with one named line for a bad PORT', async () => {
      const result = await startServer({ CORE_API_KEYS: apiKey, PORT: 'abc', HOST: '127.0.0.1' });
      expect(result.code).toBe(1);
      expect(result.output.trim()).toBe(PORT_MESSAGE);
    }, 30_000);

    it('accepts an IP address or a host name in HOST', () => {
      for (const host of ['0.0.0.0', '::', '::1', 'localhost', 'my_host', 'core-api', 'api.example.test']) {
        expect(loadServerSettings({ HOST: host }).host, host).toBe(host);
      }
    });

    it('refuses any other HOST form and names only the variable', () => {
      for (const host of ['user:pw-marker@127.0.0.1', 'http://pw-marker', 'pw-marker/path', 'pw marker', '[::1]', '-pw-marker', 'pw-marker:80']) {
        expect(() => loadServerSettings({ HOST: host }), host).toThrow(HOST_MESSAGE);
      }
    });

    it('stops the start with the HOST line and no HOST value for a bad HOST', async () => {
      const result = await startServer({ CORE_API_KEYS: apiKey, PORT: '3999', HOST: 'user:pw-marker@127.0.0.1' });
      expect(result.code).toBe(1);
      expect(result.output.trim()).toBe(HOST_MESSAGE);
    }, 30_000);

    it('keeps the HOST value out of the failed-to-start line when HOST does not resolve', async () => {
      const result = await startServer({ CORE_API_KEYS: apiKey, PORT: '3999', HOST: 'host-marker.invalid', ...certificateFiles() });
      expect(result.code).toBe(1);
      const failures = result.output.split('\n').filter((line) => line.startsWith('core-api failed to start:'));
      expect(failures, result.output).toHaveLength(1);
      expect(result.output).not.toContain('host-marker');
    }, 30_000);

    describe('with a port a test listener holds', () => {
      let holder: Server;
      let heldPort: number;

      beforeEach(async () => {
        holder = createServer();
        await new Promise<void>((resolve) => holder.listen(0, '127.0.0.1', resolve));
        heldPort = (holder.address() as { port: number }).port;
      });

      afterEach(async () => {
        await new Promise<void>((resolve) => holder.close(() => resolve()));
      });

      it('stops the start with one failed-to-start line and no stack trace', async () => {
        const result = await startServer({
          CORE_API_KEYS: apiKey,
          PORT: String(heldPort),
          HOST: '127.0.0.1',
        });
        expect(result.code).toBe(1);
        const failures = result.output.split('\n').filter((line) => line.startsWith('core-api failed to start:'));
        expect(failures, result.output).toHaveLength(1);
        expect(result.output).not.toMatch(/^\s+at /m);
      }, 30_000);
    });
  });
});
