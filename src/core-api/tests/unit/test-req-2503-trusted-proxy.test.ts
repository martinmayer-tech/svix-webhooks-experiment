// REQ-2503: behind a listed proxy, each caller has its own limit (ADR-0060).
import { spawnSync } from 'node:child_process';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

const BALANCER = '10.0.3.7';
const TRUSTED = ['10.0.0.0/16'];

const apps: { close: () => Promise<unknown> }[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

/** Gives a call that a proxy or a caller sends from one address, and that answers with the status. */
function build(trustedProxies: string[] | undefined) {
  const starting = buildApp({ apiKeys: ['right-key'], limits: { requests: 3, trustedProxies } });
  return async (remoteAddress: string, forwardedFor: string) => {
    const app = await starting;
    if (!apps.includes(app)) apps.push(app);
    const reply = await app.inject({ url: '/openapi.yaml', remoteAddress, headers: { 'x-forwarded-for': forwardedFor } });
    return reply.statusCode;
  };
}

describe('test-req-2503-trusted-proxy', () => {
  it('AC-1: behind a listed proxy, a caller over its limit blocks nobody else', async () => {
    const call = build(TRUSTED);
    for (let i = 0; i < 3; i += 1) expect(await call(BALANCER, '203.0.113.1')).toBe(200);
    expect(await call(BALANCER, '203.0.113.1')).toBe(429);
    expect(await call(BALANCER, '203.0.113.2')).toBe(200);
  });

  it.each([
    ['through the proxy', TRUSTED, BALANCER, (fake: string) => `${fake}, 203.0.113.1`],
    ['directly', TRUSTED, '203.0.113.1', (fake: string) => fake],
    ['with no setting', undefined, '203.0.113.1', (fake: string) => fake],
  ])('AC-2: a forged address does not help a caller %s', async (_label, trusted, from, header) => {
    const call = build(trusted);
    for (let i = 0; i < 3; i += 1) expect(await call(from, header(`198.51.100.${i + 1}`))).toBe(200);
    expect(await call(from, header('198.51.100.99'))).toBe(429);
  });

  it('AC-3: a bad value stops the start and names the setting only', () => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      env: { PATH: process.env['PATH'], CORE_API_KEYS: 'right-key', TRUSTED_PROXY_ADDRESSES: 'balancer.test' },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('TRUSTED_PROXY_ADDRESSES must');
    expect(result.stderr).not.toContain('balancer.test');
  });

  it('AC-2: the log takes the host from the request and not from the proxy header', async () => {
    const lines: string[] = [];
    const stream = new Writable({ write: (chunk: Buffer, _encoding, done) => (lines.push(chunk.toString()), done()) });
    const app = await buildApp({ apiKeys: ['right-key'], logger: { stream }, limits: { trustedProxies: TRUSTED } });
    apps.push(app);
    await app.inject({ url: '/health', remoteAddress: BALANCER, headers: { host: 'real.test', 'x-forwarded-host': 'evil.test', 'x-forwarded-for': '203.0.113.1' } });
    expect(lines.join('')).toContain('"host":"real.test"');
    expect(lines.join('')).toContain('"remoteAddress":"203.0.113.1"');
    expect(lines.join('')).not.toContain('evil.test');
  });
});
