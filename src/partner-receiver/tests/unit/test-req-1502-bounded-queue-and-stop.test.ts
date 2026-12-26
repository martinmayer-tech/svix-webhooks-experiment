// REQ-1502 receiver part: a stop ends within 2 s whatever sockets the clients hold, and the request
// in flight still gets its full reply (ADR-0041). Each test listens on an ephemeral loopback port.

import { randomBytes } from 'node:crypto';
import { connect, type AddressInfo, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

const STOP_LIMIT_MS = 2000;
const HEALTH_REQUEST = 'GET /health HTTP/1.1\r\nHost: x\r\n\r\n';
const SIGNING_SECRET = `whsec_${randomBytes(24).toString('base64')}`;

const apps: FastifyInstance[] = [];
const clients: Client[] = [];

afterEach(async () => {
  // The sockets go first, so a failed stop does not hold the cleanup.
  for (const client of clients.splice(0)) client.socket.destroy();
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

interface Client {
  socket: Socket;
  /** Everything the server sent so far. */
  received: () => string;
  /** Resolves when the received text holds the given part. */
  until: (part: string) => Promise<void>;
  closed: Promise<void>;
}

async function openClient(port: number): Promise<Client> {
  const socket = connect(port, '127.0.0.1');
  let text = '';
  socket.on('data', (chunk) => (text += chunk.toString('latin1')));
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => socket.once('close', () => resolve()));
  const client: Client = {
    socket,
    received: () => text,
    until: async (part) => {
      while (!text.includes(part)) await new Promise((resolve) => setTimeout(resolve, 5));
    },
    closed,
  };
  clients.push(client);
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  return client;
}

async function listeningReceiver(): Promise<{ app: FastifyInstance; port: number }> {
  const app = buildApp({
    settings: loadSettings({
      RECEIVER_SIGNING_SECRET: SIGNING_SECRET,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
    }),
  });
  apps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  return { app, port: (app.server.address() as AddressInfo).port };
}

/** Starts the stop and gives its time in ms, or fails when it takes longer than the limit. */
async function stopTime(stop: Promise<unknown>, startedAt: number): Promise<number> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no stop within ${STOP_LIMIT_MS} ms`)), STOP_LIMIT_MS);
  });
  await Promise.race([stop, late]).finally(() => clearTimeout(timer));
  return performance.now() - startedAt;
}

/** A signed delivery, split before its last byte. */
function signedDelivery(): { head: string; tail: string } {
  const body = JSON.stringify({
    id: '0f8fad5b-d9cb-469f-a165-70867728950e',
    type: 'order.fulfilled',
    occurredAt: '2026-12-26T10:00:00.000Z',
    data: {},
  });
  const sentAt = new Date();
  const signature = new Webhook(SIGNING_SECRET).sign('msg_1502', sentAt, body);
  const head = [
    'POST /webhooks HTTP/1.1',
    'Host: x',
    'Content-Type: application/json',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'svix-id: msg_1502',
    `svix-timestamp: ${Math.floor(sentAt.getTime() / 1000)}`,
    `svix-signature: ${signature}`,
    '',
    body.slice(0, -1),
  ].join('\r\n');
  return { head, tail: body.slice(-1) };
}

describe('req-1502-bounded-queue-and-stop: AC-3 the receiver stop', () => {
  it('resolves within 2 s with one idle keep-alive socket and one socket that sent nothing', async () => {
    const { app, port } = await listeningReceiver();
    const idle = await openClient(port);
    idle.socket.write(HEALTH_REQUEST);
    await idle.until('{"status":"ok"}');
    const silent = await openClient(port);

    expect(await stopTime(app.close(), performance.now())).toBeLessThan(STOP_LIMIT_MS);
    await Promise.all([idle.closed, silent.closed]);
  });

  it('answers a delivery held open across the stop in full, with Connection close', async () => {
    const { app, port } = await listeningReceiver();
    const { head, tail } = signedDelivery();
    const client = await openClient(port);
    const reached = new Promise<void>((resolve) => app.server.once('request', () => resolve()));
    client.socket.write(head);
    await reached;

    const startedAt = performance.now();
    const stop = app.close();
    // Longer than the 250 ms quiet time, so an open request is what keeps the socket.
    await new Promise((resolve) => setTimeout(resolve, 600));
    client.socket.write(tail);

    expect(await stopTime(stop, startedAt)).toBeLessThan(STOP_LIMIT_MS);
    await client.closed;
    const reply = client.received();
    // The body breaks the event schema on purpose, so the reply has a body to check in full.
    expect(reply).toMatch(/^HTTP\/1\.1 400 Bad Request\r\n/);
    expect(reply).toMatch(/\r\nconnection: close\r\n/i);
    expect(JSON.parse(reply.split('\r\n\r\n')[1] ?? '')).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('answers a first request that arrives just after the stop starts, not 503', async () => {
    const { app, port } = await listeningReceiver();
    const client = await openClient(port);
    // One full round trip on a second socket, so the server has accepted the first.
    const other = await openClient(port);
    other.socket.write(HEALTH_REQUEST);
    await other.until('{"status":"ok"}');

    const startedAt = performance.now();
    const stop = app.close();
    client.socket.write(HEALTH_REQUEST);

    expect(await stopTime(stop, startedAt)).toBeLessThan(STOP_LIMIT_MS);
    await client.closed;
    expect(client.received()).toMatch(/^HTTP\/1\.1 200 OK\r\n/);
    expect(client.received()).toMatch(/\r\nconnection: close\r\n/i);
    expect(client.received()).toContain('{"status":"ok"}');
  });
});
