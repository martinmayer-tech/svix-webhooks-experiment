// REQ-1502: the site stops within 2 s whatever its clients hold, and still answers an open request.
//
// ../../src/app.js
//   buildApp(options: { settings: SiteSettings; logger?: false }): FastifyInstance

import { connect, type AddressInfo, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

const SETTINGS = { bffOrigin: 'http://127.0.0.1:3400', port: 3500, host: '127.0.0.1' };

const sockets: Socket[] = [];
let app: FastifyInstance | undefined;

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  await app?.close();
  app = undefined;
});

interface Client {
  send: (path: string) => void;
  received: () => string;
  closed: Promise<void>;
}

/** Opens a raw keep-alive socket. */
async function openClient(port: number): Promise<Client> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let text = '';
  socket.on('data', (chunk: Buffer) => (text += chunk.toString('latin1')));
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => socket.once('close', () => resolve()));
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  return {
    send: (path) => socket.write(`GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`),
    received: () => text,
    closed,
  };
}

/** Starts the site with one extra route that answers only after the test releases it. */
async function startWithHeldRoute() {
  let release = (): void => undefined;
  let markArrived = (): void => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  const arrived = new Promise<void>((resolve) => (markArrived = resolve));
  const started = buildApp({ settings: SETTINGS, logger: false });
  app = started;
  started.get('/held', async () => {
    markArrived();
    await released;
    return { held: 'done' };
  });
  await started.listen({ port: 0, host: '127.0.0.1' });
  return { app: started, port: (started.server.address() as AddressInfo).port, release, arrived };
}

async function idleClient(port: number): Promise<Client> {
  const client = await openClient(port);
  client.send('/health');
  await expect.poll(client.received).toContain('{"status":"ok"}');
  return client;
}

describe('req-1502-bounded-queue-and-stop', () => {
  it('req-1502-bounded-queue-and-stop: AC-3 the site closes within 2000 ms with an idle and a silent socket', async () => {
    const site = await startWithHeldRoute();
    const idle = await idleClient(site.port);
    const silent = await openClient(site.port);

    const startedAt = Date.now();
    await site.app.close();
    expect(Date.now() - startedAt).toBeLessThan(2000);
    await Promise.all([idle.closed, silent.closed]);
  }, 10_000);

  it('req-1502-bounded-queue-and-stop: AC-3 a request open across the close gets its full reply with Connection close', async () => {
    const site = await startWithHeldRoute();
    await idleClient(site.port);
    const silent = await openClient(site.port);
    const open = await openClient(site.port);
    open.send('/held');
    await site.arrived;

    const closing = site.app.close();
    // Longer than the 250 ms quiet time, so an open request must hold the sockets.
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(open.received()).toBe('');
    // A request that arrives in this time still gets its contract reply, not a 503.
    silent.send('/health');
    await expect.poll(silent.received).toContain('{"status":"ok"}');
    expect(silent.received()).toMatch(/^HTTP\/1\.1 200 /);
    expect(silent.received()).toMatch(/\r\nconnection: close\r\n/i);

    const releasedAt = Date.now();
    site.release();
    await closing;
    expect(Date.now() - releasedAt).toBeLessThan(2000);
    await open.closed;
    expect(open.received()).toMatch(/^HTTP\/1\.1 200 /);
    expect(open.received()).toMatch(/\r\nconnection: close\r\n/i);
    expect(open.received()).toContain('{"held":"done"}');
  }, 10_000);
});
