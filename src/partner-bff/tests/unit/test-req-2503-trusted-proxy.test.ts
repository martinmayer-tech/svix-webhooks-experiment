// REQ-2503: behind a listed proxy, each caller has its own limit (ADR-0060).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN } from './support.js';

const BALANCER = '10.0.3.7';
const TRUSTED = ['10.0.0.0/16'];
const ENV = { RECEIVER_URL: 'https://receiver.test', RECEIVER_READ_TOKEN: 'bff-read-token-test-value-0123456789', BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN };

const apps: { close: () => Promise<unknown> }[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

/** Gives a call that a proxy or a caller sends from one address, and that answers with the status. */
function build(trustedProxies: string[] | undefined) {
  const app = buildApp({ settings: loadSettings(ENV), logger: false, limits: { failures: 3, trustedProxies } });
  apps.push(app);
  return async (remoteAddress: string, forwardedFor: string, extra: Record<string, string> = {}) => {
    const headers = { authorization: 'Bearer wrong-token', 'x-forwarded-for': forwardedFor, ...extra };
    return (await app.inject({ url: '/v1/summary', remoteAddress, headers })).statusCode;
  };
}

describe('test-req-2503-trusted-proxy', () => {
  it('AC-1: behind a listed proxy, a caller over its limit blocks nobody else', async () => {
    const call = build(TRUSTED);
    for (let i = 0; i < 3; i += 1) expect(await call(BALANCER, '203.0.113.1')).toBe(401);
    expect(await call(BALANCER, '203.0.113.1')).toBe(429);
    expect(await call(BALANCER, '203.0.113.2')).toBe(401);
  });

  it.each([
    ['through the proxy', TRUSTED, BALANCER, (fake: string) => `${fake}, 203.0.113.1`],
    ['directly', TRUSTED, '203.0.113.1', (fake: string) => fake],
    ['with no setting', undefined, '203.0.113.1', (fake: string) => fake],
  ])('AC-2: a forged address does not help a caller %s', async (_label, trusted, from, header) => {
    const call = build(trusted);
    for (let i = 0; i < 3; i += 1) expect(await call(from, header(`198.51.100.${i + 1}`))).toBe(401);
    expect(await call(from, header('198.51.100.99'))).toBe(429);
  });

  it('AC-3: a bad value stops the start and names the setting only', () => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      env: { PATH: process.env['PATH'], ...ENV, TRUSTED_PROXY_ADDRESSES: 'balancer.test' },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('TRUSTED_PROXY_ADDRESSES must');
    expect(result.stderr).not.toContain('balancer.test');
  });

  it('AC-2: a forwarded host never passes the host allowlist', async () => {
    const call = build(TRUSTED);
    expect(await call(BALANCER, '203.0.113.1', { host: 'evil.test', 'x-forwarded-host': 'localhost' })).toBe(421);
  });
});
