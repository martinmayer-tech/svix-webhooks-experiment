import { readFileSync } from 'node:fs';
import { request as forward } from 'node:https';
import { createServer, type Server } from 'node:https';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { callOverTls, certificate, docker, startContainer, untilHealthy } from './containers.js';

const SERVICE_PORT = 3860;
const BALANCER_PORT = 3861;
const BALANCER = '127.0.0.9';
const LIMIT = 5;

test.describe('req-2503-trusted-proxy: callers behind a load balancer', () => {
  test.skip(process.platform !== 'linux', 'macOS gives a process one loopback address, and the test needs several.');

  let tls: Awaited<ReturnType<typeof certificate>>;
  let balancer: Server;
  let name = '';

  test.beforeAll(async () => {
    tls = await certificate();
    const [cert, key] = ['cert.pem', 'key.pem'].map((file) => readFileSync(join(tls.folder, file)));
    // Works as an Application Load Balancer does: it adds the caller address at the right end, and takes any certificate.
    balancer = createServer({ cert, key }, (incoming, outgoing) => {
      const sent = incoming.headers['x-forwarded-for'];
      const headers = { ...incoming.headers, 'x-forwarded-for': [sent, incoming.socket.remoteAddress].filter(Boolean).join(', ') };
      const target = { host: '127.0.0.1', port: SERVICE_PORT, path: incoming.url, method: incoming.method, headers };
      incoming.pipe(
        forward({ ...target, localAddress: BALANCER, rejectUnauthorized: false, agent: false }, (reply) => {
          outgoing.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.pipe(outgoing);
        }),
      );
    });
    await new Promise<void>((resolve) => balancer.listen(BALANCER_PORT, '127.0.0.1', resolve));
    name = await startContainer('core-api', SERVICE_PORT, tls.folder, {
      CORE_API_KEYS: 'a-made-up-key-for-this-test',
      RATE_LIMIT_PER_MINUTE: String(LIMIT),
      TRUSTED_PROXY_ADDRESSES: `${BALANCER}/32`,
    });
    await untilHealthy(name, SERVICE_PORT);
  });
  test.afterAll(async () => {
    if (name !== '') await docker('rm', '--force', '--volumes', name);
    balancer.closeAllConnections();
    balancer.close();
    tls.remove();
  });

  const call = (localAddress: string, port: number, fake?: string) =>
    callOverTls(port, '/openapi.yaml', { localAddress, headers: fake === undefined ? {} : { 'x-forwarded-for': fake } });

  test('AC-1, AC-2: one caller over its limit blocks no other, and a forged address does not help it', async () => {
    for (let count = 0; count < LIMIT; count += 1) expect(await call('127.0.0.2', BALANCER_PORT)).toBe(200);
    expect(await call('127.0.0.2', BALANCER_PORT)).toBe(429);
    expect(await call('127.0.0.2', BALANCER_PORT, '198.51.100.7')).toBe(429);
    expect(await call('127.0.0.2', BALANCER_PORT, `198.51.100.8, ${BALANCER}`)).toBe(429);
    expect(await call('127.0.0.3', BALANCER_PORT)).toBe(200);
  });

  test('AC-2: a caller that goes round the balancer cannot forge its address', async () => {
    for (let count = 0; count < LIMIT; count += 1) expect(await call('127.0.0.4', SERVICE_PORT, `198.51.100.${count}`)).toBe(200);
    expect(await call('127.0.0.4', SERVICE_PORT, '198.51.100.99')).toBe(429);
  });
});
