// REQ-1604: the BFF limits requests per address (ADR-0045).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const ORIGIN = 'https://site.test';
const ENV = {
  RECEIVER_URL: 'https://receiver.test:3300',
  RECEIVER_READ_TOKEN: 'bff-read-token-test-value-0123456789', BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
  BFF_ALLOWED_ORIGIN: ORIGIN,
};
const ROOT = fileURLToPath(new URL('../..', import.meta.url));

let app: ReturnType<typeof buildApp> | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('test-req-1604-bff-limits', () => {
  it('AC-1: the sixth request gets 429 with the wait, nosniff, and CORS headers, and no receiver call', async () => {
    let calls = 0;
    const bff = signedIn(buildApp({
      settings: loadSettings(ENV),
      logger: false,
      limits: { requests: 5 },
      fetch: async () => {
        calls += 1;
        return new Response('{}', { status: 500 });
      },
    }));
    app = bff;
    const get = (url: string, remoteAddress = '203.0.113.1') => bff.inject({ url, remoteAddress, headers: { origin: ORIGIN } });
    for (let i = 0; i < 5; i += 1) expect((await get('/v1/summary')).statusCode).toBe(502);
    const refused = await get('/v1/summary');
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toEqual({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } });
    expect(refused.headers).toMatchObject({
      'retry-after': '60',
      'x-content-type-options': 'nosniff',
      'access-control-allow-origin': ORIGIN,
      // Without this, a page script on the site origin cannot read the wait.
      'access-control-expose-headers': 'Retry-After',
    });
    expect(calls).toBe(5);
    expect((await get('/health')).statusCode).toBe(200);
    expect((await get('/v1/summary', '203.0.113.2')).statusCode).toBe(502);
  });

  it('REQ-1601 AC-3: a bad limit stops the start and names the variable, not the value', () => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: ROOT,
      env: { PATH: process.env['PATH'], ...ENV, PORT: '1', RATE_LIMIT_PER_MINUTE: '6oo' },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('RATE_LIMIT_PER_MINUTE must be a whole number from 1 to 1000000.');
    expect(result.stderr).not.toContain('6oo');
  }, 20_000);
});
