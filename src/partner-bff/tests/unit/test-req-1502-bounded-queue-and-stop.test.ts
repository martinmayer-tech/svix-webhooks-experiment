// REQ-1502 (BFF part): a stop answers the open request with Connection: close and never waits for
// an idle or silent socket (ADR-0041).

import { connect, type AddressInfo, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type FetchLike } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const EMPTY_LIST = { data: [], nextCursor: null, stats: { total: 0, byEventType: {} } };

const sockets: Socket[] = [];
const openApps: FastifyInstance[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const app of openApps.splice(0)) await app.close();
});

async function listenBff(fetch: FetchLike): Promise<{ app: FastifyInstance; port: number }> {
  const app = signedIn(buildApp({
    settings: loadSettings({
      RECEIVER_URL: 'https://receiver.test:3300',
      RECEIVER_READ_TOKEN: 'bff-read-token-test-value-0123456789', BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
    }),
    logger: false,
    fetch,
  }));
  openApps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  return { app, port: (app.server.address() as AddressInfo).port };
}

interface Client {
  socket: Socket;
  received: () => string;
  closed: Promise<void>;
}

/** Opens a socket and keeps every byte it gets. */
async function open(port: number): Promise<Client> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  const chunks: Buffer[] = [];
  socket.on('data', (chunk: Buffer) => chunks.push(chunk));
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => socket.once('close', () => resolve()));
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  return { socket, received: () => Buffer.concat(chunks).toString(), closed };
}

/** Opens a socket that has carried one keep-alive reply. */
async function openIdle(port: number): Promise<Client> {
  const client = await open(port);
  client.socket.write('GET /health HTTP/1.1\r\nHost: x\r\n\r\n');
  await expect.poll(client.received).toContain('{"status":"ok"}');
  return client;
}

/** Runs app.close() and gives its time in ms. */
async function timeClose(app: FastifyInstance): Promise<number> {
  const start = performance.now();
  await app.close();
  return performance.now() - start;
}

describe('REQ-1502 AC-3: the BFF stops within 2 s and answers the open request', () => {
  it('closes an idle socket and a silent socket', async () => {
    const { app, port } = await listenBff(async () => Response.json(EMPTY_LIST));
    const idle = await openIdle(port);
    const silent = await open(port);

    expect(await timeClose(app)).toBeLessThan(2000);
    await Promise.all([idle.closed, silent.closed]);
  });

  it('sends the full reply in flight with Connection: close', async () => {
    let answer = (): void => undefined;
    let asked = false;
    const { app, port } = await listenBff(
      () =>
        new Promise((resolve) => {
          asked = true;
          answer = () => resolve(Response.json(EMPTY_LIST));
        }),
    );
    await openIdle(port);
    await open(port);
    const held = await open(port);
    held.socket.write(`GET /v1/summary HTTP/1.1\r\nHost: localhost\r\nAuthorization: Bearer ${SIGN_IN_TOKEN}\r\n\r\n`);
    await expect.poll(() => asked).toBe(true);

    const closing = timeClose(app);
    // Longer than the quiet time, so only the open request keeps the sockets.
    await new Promise((resolve) => setTimeout(resolve, 500));
    answer();
    expect(await closing).toBeLessThan(2000);
    await held.closed;

    const [head = '', body = ''] = held.received().split('\r\n\r\n');
    expect(head).toMatch(/^HTTP\/1\.1 200 OK/);
    expect(head.toLowerCase()).toContain('connection: close');
    expect(JSON.parse(body)).toEqual({ total: 0, byEventType: {}, lastReceivedAt: null });
  });
});
