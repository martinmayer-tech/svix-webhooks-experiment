// REQ-1304: the BFF refuses a RECEIVER_URL with a user part (C3), and a receiver 400 on the
// summary call gets 502, while the list call keeps its 400 mapping (C4). See ADR-0037.

import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const URL_MESSAGE = 'RECEIVER_URL must be an absolute http or https URL with no user part.';

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function thrownMessage(env: Record<string, string>): string {
  try {
    loadSettings(env);
  } catch (error) {
    return (error as Error).message;
  }
  return 'no error';
}

describe('REQ-1304 AC-1: a receiver URL with a user part stops the start', () => {
  it.each(['http://user@127.0.0.1:3300', 'http://user:pw@127.0.0.1:3300', 'https://:pw@receiver.test/'])(
    'refuses %s with a fixed message that names the variable only',
    (receiverUrl) => {
      const message = thrownMessage({ RECEIVER_URL: receiverUrl, RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN });
      expect(message).toBe(URL_MESSAGE);
      expect(message).not.toContain('user@');
      expect(message).not.toContain('pw');
      expect(message).not.toContain('127.0.0.1');
    },
  );

  it('names the same rule for a URL that is not http', () => {
    expect(thrownMessage({ RECEIVER_URL: 'ftp://receiver.test', RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN })).toBe(URL_MESSAGE);
  });

  it('keeps a URL with no user part as given, path and port included', () => {
    const settings = loadSettings({ RECEIVER_URL: 'http://127.0.0.1:3300/base/', RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN });
    expect(settings.receiverUrl).toBe('http://127.0.0.1:3300/base/');
  });
});

describe('REQ-1304 AC-2 and AC-3: a receiver 400', () => {
  function startBff(): FastifyInstance {
    const app = signedIn(buildApp({
      settings: loadSettings({ RECEIVER_URL: 'https://receiver.test:3300', RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN }),
      logger: false,
      fetch: async () => new Response('{}', { status: 400 }),
    }));
    openApps.push(app);
    return app;
  }

  it('gets 502 UPSTREAM_ERROR on the summary call', async () => {
    const reply = await startBff().inject({ method: 'GET', url: '/v1/summary' });
    expect(reply.statusCode).toBe(502);
    expect((reply.json() as { error: { code: string } }).error.code).toBe('UPSTREAM_ERROR');
  });

  it('keeps 400 VALIDATION_ERROR on the list call', async () => {
    const reply = await startBff().inject({ method: 'GET', url: '/v1/webhooks' });
    expect(reply.statusCode).toBe(400);
    expect((reply.json() as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
  });
});
