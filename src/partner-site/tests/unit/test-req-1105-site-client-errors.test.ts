// REQ-1105: the site answers 404 NOT_FOUND for any framework client error.
//
// ../../src/app.js
//   buildApp(options: { settings: SiteSettings; logger?: false | { level: string; stream: Writable } }): FastifyInstance

import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

const SETTINGS = { bffOrigin: 'http://127.0.0.1:3400', port: 3500, host: '127.0.0.1' };
const ERROR_LEVEL = 50;

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

function captureLog(): { stream: Writable; lines: Record<string, unknown>[] } {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const text of chunk.toString('utf8').split('\n')) {
        if (text.trim() !== '') lines.push(JSON.parse(text) as Record<string, unknown>);
      }
      done();
    },
  });
  return { stream, lines };
}

async function post(target: FastifyInstance, url: string, payload?: string) {
  return target.inject({
    method: 'POST',
    url,
    headers: { 'content-type': 'application/json' },
    ...(payload === undefined ? {} : { payload }),
  });
}

function expectNotFound(reply: Awaited<ReturnType<typeof post>>): void {
  expect(reply.statusCode).toBe(404);
  expect(reply.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'The route does not exist.' } });
  expect(reply.headers['x-content-type-options']).toBe('nosniff');
}

describe('req-1105-site-client-errors', () => {
  it.each(['/', '/health', '/config.json', '/nope'])('AC-1: a malformed JSON body to POST %s gets 404', async (url) => {
    app = buildApp({ settings: SETTINGS, logger: false });
    expectNotFound(await post(app, url, '{bad'));
  });

  it.each(['/', '/app.js'])('AC-2: an empty JSON body to POST %s gets 404', async (url) => {
    app = buildApp({ settings: SETTINGS, logger: false });
    expectNotFound(await post(app, url));
  });

  it('AC-3: a client error logs no line at error level', async () => {
    const log = captureLog();
    app = buildApp({ settings: SETTINGS, logger: { level: 'info', stream: log.stream } });
    for (const url of ['/', '/health', '/config.json', '/nope']) expectNotFound(await post(app, url, '{bad'));
    for (const url of ['/', '/app.js']) expectNotFound(await post(app, url));

    expect(log.lines.filter((line) => (line.level as number) >= ERROR_LEVEL)).toEqual([]);
    expect(log.lines.filter((line) => line.msg === 'request failed')).toEqual([]);
    const requestLines = log.lines.filter((line) => line.msg === 'request completed');
    expect(requestLines).toHaveLength(6);
    for (const line of requestLines) {
      expect(line).toMatchObject({ method: 'POST', statusCode: 404 });
      expect(typeof line.route).toBe('string');
    }
  });

  it('a path with a broken percent code gets 404 and logs no error line', async () => {
    const log = captureLog();
    app = buildApp({ settings: SETTINGS, logger: { level: 'info', stream: log.stream } });
    const reply = await app.inject({ method: 'GET', url: '/%E0%A4%A' });

    expectNotFound(reply);
    expect(log.lines.filter((line) => (line.level as number) >= ERROR_LEVEL)).toEqual([]);
  });
});
