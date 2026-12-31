import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import { SERVICES, type ServiceId } from '../../src/build.js';
import { imageName } from '../../src/images.js';
import { certificate, docker, LOCKED_DOWN, startContainer, untilHealthy } from './containers.js';

const TOKEN = 'a-made-up-token-for-this-test-only-0123456789';
const FIRST_PORT = 3850;
const MAX_IMAGE_BYTES = 250_000_000;
const HEALTH_CHECK = ['/nodejs/bin/node', 'bin/health-check.mjs'];

test.describe('req-2502-service-images: each service runs from its image', () => {
  test.skip(process.platform !== 'linux', 'The containers use the host network, which Docker Desktop does not share.');

  let standIn: Server;
  let standInUrl = '';
  let tls: Awaited<ReturnType<typeof certificate>>;
  const names: string[] = [];

  test.beforeAll(async () => {
    tls = await certificate();
    // Stands in for Svix and SQS, which the dispatcher calls at its start.
    standIn = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    });
    await new Promise<void>((resolve) => standIn.listen(0, '127.0.0.1', resolve));
    standInUrl = `http://127.0.0.1:${(standIn.address() as AddressInfo).port}`;
  });
  test.afterAll(async () => {
    if (names.length > 0) await docker('rm', '--force', '--volumes', ...names);
    standIn.closeAllConnections();
    standIn.close();
    tls.remove();
  });

  const settings = (service: ServiceId): Record<string, string> =>
    ({
      'core-api': { CORE_API_KEYS: TOKEN },
      'webhook-dispatcher': {
        SVIX_SERVER_URL: standInUrl, SVIX_AUTH_TOKEN: TOKEN, SQS_QUEUE_URL: `${standInUrl}/000000000000/queue`, SQS_ENDPOINT: standInUrl,
        AWS_REGION: 'eu-west-1', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test',
      },
      'partner-portal': { SVIX_SERVER_URL: standInUrl, SVIX_AUTH_TOKEN: TOKEN, PORTAL_OPERATOR_TOKEN: TOKEN },
      'partner-receiver': {
        RECEIVER_SIGNING_SECRET: `whsec_${Buffer.from(TOKEN).toString('base64')}`, RECEIVER_AUTH_TYPE: 'none', RECEIVER_READ_TOKEN: TOKEN,
      },
      'partner-bff': { RECEIVER_URL: standInUrl, RECEIVER_READ_TOKEN: TOKEN, BFF_SIGN_IN_TOKEN: `${TOKEN}-2` },
      'partner-site': { SITE_BFF_URL: standInUrl },
    })[service];

  for (const [index, service] of SERVICES.entries()) {
    test(`AC-1, AC-2, AC-3: ${service} answers over TLS with no root and no writes, and stops in time`, async () => {
      const image = JSON.parse((await docker('image', 'inspect', imageName(service))).output) as { Size: number }[];
      expect(image[0]?.Size).toBeLessThan(MAX_IMAGE_BYTES);

      const port = FIRST_PORT + index;
      const name = await startContainer(service, port, tls.folder, settings(service));
      names.push(name);
      await untilHealthy(name, port);
      const uid = await docker('exec', name, '/nodejs/bin/node', '-p', 'process.getuid()');
      expect(uid.output.trim()).toBe('65532');

      expect((await docker('exec', name, ...HEALTH_CHECK)).code).toBe(0);
      // Port 1 has no service, so the check must fail.
      expect((await docker('exec', '--env', 'PORT=1', name, ...HEALTH_CHECK)).code).toBe(1);

      const from = Date.now();
      expect((await docker('stop', '--time', '10', name)).code).toBe(0);
      expect(Date.now() - from).toBeLessThan(10_000);
      expect((await docker('inspect', '--format', '{{.State.ExitCode}}', name)).output.trim()).toBe('0');
    });

    test(`AC-2: ${service} names a missing setting and exits with 1`, async () => {
      const started = await docker('run', '--rm', ...LOCKED_DOWN, imageName(service));
      expect(started.code).toBe(1);
      expect(started.output).toMatch(/\b[A-Z][A-Z_]+\b (is not set|must)/);
    });
  }

  test('AC-1: an image holds no shell and no package manager', async () => {
    for (const program of ['/bin/sh', '/bin/bash', '/usr/bin/npm', '/usr/local/bin/npm']) {
      expect((await docker('run', '--rm', '--entrypoint', program, imageName('core-api'), '-c', 'exit 0')).code, program).toBe(127);
    }
  });
});
