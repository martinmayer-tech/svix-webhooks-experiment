// REQ-1801, REQ-1802: the service serves no clear text beyond loopback, and serves HTTPS with a certificate (ADR-0047).
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { copyFileSync, readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { request } from 'node:https';
import { createServer, type AddressInfo } from 'node:net';
import type { TLSSocket } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { certificateFiles } from './certificates.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ENV = {
  // Not credentials. The dispatcher signs its SQS calls with this pair.
  AWS_ACCESS_KEY_ID: 'test',
  AWS_SECRET_ACCESS_KEY: 'test',
  AWS_REGION: 'eu-west-2',
  SQS_ENDPOINT: 'http://127.0.0.1:9',
  SQS_QUEUE_URL: 'http://127.0.0.1:9/000000000000/q',
  SVIX_SERVER_URL: 'http://127.0.0.1:9',
  SVIX_AUTH_TOKEN: randomUUID(),
};

let child: ChildProcess | undefined;
afterEach(() => child?.kill('SIGKILL'));

function start(env: Record<string, string>) {
  const started = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: ROOT,
    env: { PATH: process.env['PATH'] ?? '', ...ENV, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child = started;
  let output = '';
  started.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
  started.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
  return { output: () => output, exit: once(started, 'close').then(([code]) => code as number | null) };
}

async function freePort(): Promise<number> {
  const holder = createServer().listen(0, '127.0.0.1');
  await once(holder, 'listening');
  const { port } = holder.address() as AddressInfo;
  await new Promise((resolve) => holder.close(resolve));
  return port;
}

/** Reads /health over TLS on a fresh connection. Trusts only the given certificate. */
function health(port: number, certFile: string): Promise<{ status: number | undefined; serial: string }> {
  return new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port, path: '/health', ca: readFileSync(certFile), agent: false }, (response) => {
      const { serialNumber } = (response.socket as TLSSocket).getPeerCertificate();
      response.resume().on('end', () => resolve({ status: response.statusCode, serial: serialNumber }));
    })
      .on('error', reject)
      .end();
  });
}

describe('test-req-1801-start-check', () => {
  // A container runs the service as process 1, which ignores a signal with no handler (REQ-2502).
  it('REQ-2502 AC-2: a stop during the event type calls exits 0 at once', async () => {
    // Takes each call and never answers.
    const svix = createHttpServer().listen(0, '127.0.0.1');
    await once(svix, 'listening');
    svix.unref();
    const { exit } = start({ PORT: String(await freePort()), SVIX_SERVER_URL: `http://127.0.0.1:${(svix.address() as AddressInfo).port}` });
    await once(svix, 'request');
    const from = Date.now();
    child?.kill('SIGTERM');
    expect(await exit).toBe(0);
    expect(Date.now() - from).toBeLessThan(3_000);
  }, 30_000);

  it('REQ-1801 AC-1: a start beyond loopback with no certificate exits 1 and names both settings', async () => {
    const { output, exit } = start({ HOST: '0.0.0.0', PORT: String(await freePort()) });
    expect(await exit).toBe(1);
    expect(output()).toBe('HOST must be a loopback address unless TLS_CERT_FILE and TLS_KEY_FILE are set.\n');
  }, 30_000);

  it('REQ-1802 AC-1, AC-2: with a certificate it serves HTTPS beyond loopback, and SIGHUP renews the pair', async () => {
    const svix = createHttpServer((incoming, response) => {
      const now = '2026-12-12T03:00:00.000Z';
      incoming.resume().on('end', () => {
        response.writeHead(201, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ name: 'x', description: 'x', createdAt: now, updatedAt: now, deprecated: false }));
      });
    }).listen(0, '127.0.0.1');
    await once(svix, 'listening');
    svix.unref();
    const files = certificateFiles();
    const port = await freePort();
    const { output, exit } = start({ HOST: '0.0.0.0', PORT: String(port), ...files, SVIX_SERVER_URL: `http://127.0.0.1:${(svix.address() as AddressInfo).port}` });
    await expect.poll(output, { timeout: 20_000 }).toContain('Server listening');

    const first = await health(port, files.TLS_CERT_FILE);
    expect(first.status).toBe(200);
    await expect(fetch(`http://127.0.0.1:${port}/health`)).rejects.toThrow();

    const renewed = certificateFiles();
    copyFileSync(renewed.TLS_CERT_FILE, files.TLS_CERT_FILE);
    copyFileSync(renewed.TLS_KEY_FILE, files.TLS_KEY_FILE);
    child?.kill('SIGHUP');
    await expect.poll(output, { timeout: 5000 }).toContain('TLS certificate reloaded');
    const second = await health(port, files.TLS_CERT_FILE);
    expect(second.status).toBe(200);
    expect(second.serial).not.toBe(first.serial);

    child?.kill('SIGTERM');
    expect(await exit).toBe(0);
    expect(output()).not.toMatch(/tls-pair-marker|PRIVATE KEY/);
  }, 40_000);
});
