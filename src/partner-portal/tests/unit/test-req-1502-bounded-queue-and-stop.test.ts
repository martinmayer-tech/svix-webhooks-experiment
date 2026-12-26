// REQ-1502 (portal part): the stop rule of ADR-0041. A stop closes idle and silent sockets within
// 2 s, and a request in flight still gets its full reply with `Connection: close`.

import { connect, type AddressInfo, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { PartnerApp, PortalSvix } from '../../src/svix-port.js';
import { createFakeSvix, quietLogStream } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const STOP_LIMIT_MS = 2000;

interface Client {
  socket: Socket;
  received: () => string;
  closed: Promise<void>;
}

const apps: FastifyInstance[] = [];
const sockets: Socket[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const app of apps.splice(0)) await app.close();
});

async function listen(svix: PortalSvix): Promise<{ app: FastifyInstance; port: number }> {
  const app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream() });
  apps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  return { app, port: (app.server.address() as AddressInfo).port };
}

async function open(port: number): Promise<Client> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let text = '';
  socket.on('data', (chunk: Buffer) => (text += chunk.toString('latin1')));
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => socket.once('close', () => resolve()));
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  return { socket, received: () => text, closed };
}

async function waitFor(check: () => boolean): Promise<void> {
  const end = Date.now() + 3000;
  while (!check()) {
    if (Date.now() > end) throw new Error('the condition was not met within 3 s');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

/** A fake Svix whose application list waits until the test releases it. */
function heldList(): { svix: PortalSvix; started: () => boolean; release: () => void } {
  let started = false;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const svix: PortalSvix = {
    ...createFakeSvix(),
    async listApplications(): Promise<PartnerApp[]> {
      started = true;
      await gate;
      return [{ id: 'app_1', name: 'Held partner', createdAt: new Date(0), metadata: { kind: 'partner' } }];
    },
  };
  return { svix, started: () => started, release: () => release() };
}

describe('req-1502-bounded-queue-and-stop: the portal stops within 2 s', () => {
  it('AC-3: closes with one idle keep-alive socket and one silent socket open', async () => {
    const { app, port } = await listen(createFakeSvix());
    const idle = await open(port);
    idle.socket.write('GET /health HTTP/1.1\r\nHost: x\r\nConnection: keep-alive\r\n\r\n');
    await waitFor(() => idle.received().endsWith('{"status":"ok"}'));
    const silent = await open(port);

    const started = Date.now();
    await app.close();

    expect(Date.now() - started).toBeLessThan(STOP_LIMIT_MS);
    await Promise.all([idle.closed, silent.closed]);
    expect(silent.received()).toBe('');
  }, 15_000);

  it('AC-3: a request held open across the close gets its full reply with Connection: close', async () => {
    const held = heldList();
    const { app, port } = await listen(held.svix);
    const client = await open(port);
    client.socket.write(
      `GET /v1/partners HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${OPERATOR_TOKEN}\r\nConnection: keep-alive\r\n\r\n`,
    );
    await waitFor(held.started);

    const closing = app.close();
    // Longer than the quiet time of the rule, so an open request has to hold the sockets open.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const released = Date.now();
    held.release();
    await Promise.all([closing, client.closed]);

    expect(Date.now() - released).toBeLessThan(STOP_LIMIT_MS);
    expect(client.received()).toMatch(/^HTTP\/1\.1 200 OK\r\n/);
    expect(client.received()).toMatch(/\r\nconnection: close\r\n/i);
    expect(client.received()).toContain('"name":"Held partner"');
  }, 15_000);

  it('AC-3: a request that arrives during a stop gets its own reply, not 503', async () => {
    const held = heldList();
    const { app, port } = await listen(held.svix);
    const idle = await open(port);
    const client = await open(port);
    client.socket.write(`GET /v1/partners HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${OPERATOR_TOKEN}\r\n\r\n`);
    await waitFor(held.started);

    const closing = app.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    idle.socket.write('GET /health HTTP/1.1\r\nHost: x\r\n\r\n');
    await waitFor(() => idle.received().includes('\r\n\r\n'));
    held.release();
    await closing;

    expect(idle.received()).toMatch(/^HTTP\/1\.1 200 OK\r\n/);
    expect(idle.received()).toMatch(/\r\nconnection: close\r\n/i);
  }, 15_000);
});
