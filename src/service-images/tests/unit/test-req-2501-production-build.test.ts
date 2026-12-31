// REQ-2501: each service builds to one file that plain Node runs (ADR-0059).
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Webhook } from 'svix';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServices, SERVICES, type ServiceId } from '../../src/build.js';

const source = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const TOKEN = 'a-made-up-token-for-this-test-only-0123456789';

describe('test-req-2501-production-build', () => {
  // The folder lies outside the repo, so no bundle can find a package or a source file by accident.
  const out = mkdtempSync(join(tmpdir(), 'service-build-'));
  const children: ChildProcess[] = [];
  let standIn: Server;
  let standInUrl = '';

  beforeAll(async () => {
    await buildServices(out);
    // Stands in for Svix and SQS, which the dispatcher calls at its start.
    standIn = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    });
    await new Promise<void>((resolve) => standIn.listen(0, '127.0.0.1', resolve));
    standInUrl = `http://127.0.0.1:${(standIn.address() as AddressInfo).port}`;
  }, 60_000);
  afterAll(async () => {
    for (const child of children) child.kill('SIGKILL');
    standIn.closeAllConnections();
    await new Promise((resolve) => standIn.close(resolve));
    rmSync(out, { recursive: true, force: true });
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

  /** Starts a bundle with its settings only, and gives its address once it listens. */
  const start = async (service: ServiceId) => {
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const { port } = probe.address() as AddressInfo;
    await new Promise((resolve) => probe.close(resolve));
    const child = spawn(process.execPath, ['bin/server.mjs'], { cwd: join(out, service), env: { PORT: String(port), ...settings(service) } });
    children.push(child);
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => (output += chunk.toString()));
    const url = `http://127.0.0.1:${port}`;
    for (let tries = 0; tries < 100; tries += 1) {
      if (child.exitCode !== null) break;
      if (await fetch(`${url}/health`).then((reply) => reply.status === 200, () => false)) return { child, url };
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`${service} did not start:\n${output}`);
  };

  it.each(SERVICES)('AC-1: %s runs with plain Node and serves its own files', async (service) => {
    const { child, url } = await start(service);
    const has = (path: string) => readdirSync(source(service)).includes(path);
    const body = async (path: string) => (await fetch(`${url}${path}`)).text();
    if (has('openapi.yaml')) expect(await body('/openapi.yaml')).toBe(readFileSync(source(`${service}/openapi.yaml`), 'utf8'));
    if (has('public')) expect(await body('/app.js')).toBe(readFileSync(source(`${service}/public/app.js`), 'utf8'));
    const gone = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    expect(await gone).toBe(0);
  }, 20_000);

  it('AC-1: the receiver bundle checks a delivery against the event schemas', async () => {
    const { url } = await start('partner-receiver');
    const deliver = async (id: string, event: object) => {
      const body = JSON.stringify(event);
      const at = new Date();
      const signature = new Webhook(settings('partner-receiver')['RECEIVER_SIGNING_SECRET'] ?? '').sign(id, at, body);
      const headers = {
        'content-type': 'application/json', 'svix-id': id, 'svix-timestamp': String(Math.floor(at.getTime() / 1000)), 'svix-signature': signature,
      };
      return (await fetch(`${url}/webhooks`, { method: 'POST', headers, body })).status;
    };
    const event = { id: randomUUID(), type: 'category.deleted', occurredAt: new Date().toISOString(), data: { id: randomUUID() } };
    expect(await deliver('msg_good', event)).toBe(204);
    expect(await deliver('msg_bad', { ...event, data: {} })).toBe(400);
  }, 20_000);

  it.each(SERVICES)('AC-2: the folder of %s holds the listed files only', (service) => {
    const expected = ['bin', 'schemas', 'task', ...['openapi.yaml', 'public'].filter((name) => readdirSync(source(service)).includes(name))];
    expect(readdirSync(join(out, service)).sort()).toEqual(expected.sort());
    expect(readdirSync(join(out, service, 'bin')).sort()).toEqual(['health-check.mjs', 'make-certificate.mjs', 'server.mjs', 'server.mjs.map']);
    const map = JSON.parse(readFileSync(join(out, service, 'bin', 'server.mjs.map'), 'utf8')) as { sourcesContent?: unknown; sources: string[] };
    expect(map.sourcesContent).toBeUndefined();
    expect(map.sources.filter((path) => path.includes('/tests/') || path.includes('.env'))).toEqual([]);
  });
});
