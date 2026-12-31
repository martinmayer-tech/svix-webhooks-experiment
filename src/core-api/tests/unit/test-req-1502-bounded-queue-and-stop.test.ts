// REQ-1502 core-api part: a stop never waits for an idle or silent socket, and still answers the
// open request with Connection close (ADR-0041). Each test uses real sockets on a loopback port.

import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { connect, type AddressInfo, type Socket } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';

const STOP_LIMIT_MS = 2000;
const BODY = JSON.stringify({ partnerId: 'app_2test', name: 'Ada', email: 'ada@example.com' });

describe('req-1502-bounded-queue-and-stop: core-api stops within 2 s and answers the open request', () => {
  const apiKey = randomUUID();
  let app: FastifyInstance;
  let port: number;
  let sockets: Socket[];

  beforeEach(async () => {
    sockets = [];
    app = await buildApp({ apiKeys: [apiKey] });
    await app.listen({ port: 0, host: '127.0.0.1' });
    port = (app.server.address() as AddressInfo).port;
  });

  afterEach(async () => {
    vi.useRealTimers();
    for (const socket of sockets) socket.destroy();
    await app.close();
  });

  async function openSocket(): Promise<{ socket: Socket; received: () => string; closed: Promise<unknown> }> {
    const accepted = once(app.server, 'connection');
    const socket = connect(port, '127.0.0.1');
    sockets.push(socket);
    let text = '';
    socket.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
    socket.on('error', () => undefined);
    const closed = new Promise((resolve) => socket.once('close', resolve));
    await accepted;
    return { socket, received: () => text, closed };
  }

  /** A client that got one reply and keeps its socket open. */
  async function idleSocket() {
    const client = await openSocket();
    client.socket.write('GET /health HTTP/1.1\r\nHost: x\r\n\r\n');
    await once(client.socket, 'data');
    expect(client.received()).toContain('{"status":"ok"}');
    return client;
  }

  /** A customer create whose last body byte the client holds back. */
  async function heldRequest() {
    const client = await openSocket();
    const arrived = once(app.server, 'request');
    client.socket.write(
      `POST /api/v1/customers HTTP/1.1\r\nHost: x\r\nx-api-key: ${apiKey}\r\n` +
        `Content-Type: application/json\r\nContent-Length: ${BODY.length}\r\n\r\n${BODY.slice(0, -1)}`,
    );
    await arrived;
    return client;
  }

  /** Resolves with the close time in ms, or rejects past the limit. */
  async function timedClose(limitMs: number): Promise<number> {
    const start = performance.now();
    const late = Symbol('late');
    const winner = await Promise.race([app.close(), delay(limitMs, late)]);
    if (winner === late) throw new Error(`app.close() took over ${limitMs} ms`);
    return performance.now() - start;
  }

  it('AC-3: closes within 2 s with an idle keep-alive socket and a silent socket', async () => {
    const idle = await idleSocket();
    const silent = await openSocket();

    expect(await timedClose(STOP_LIMIT_MS)).toBeLessThan(STOP_LIMIT_MS);
    await Promise.all([idle.closed, silent.closed]);
    expect(silent.received()).toBe('');
  });

  it('AC-3: gives a request held open across the close its full reply with Connection close', async () => {
    await idleSocket();
    await openSocket();
    const held = await heldRequest();

    const closing = timedClose(STOP_LIMIT_MS);
    // Past the 250 ms quiet time, so only the open request count keeps this socket alive.
    await delay(500);
    held.socket.write(BODY.slice(-1));

    expect(await closing).toBeLessThan(STOP_LIMIT_MS);
    await held.closed;
    const [head = '', body = ''] = held.received().split('\r\n\r\n');
    expect(head).toMatch(/^HTTP\/1\.1 201 /);
    expect(head.toLowerCase()).toContain('\r\nconnection: close');
    expect(JSON.parse(body)).toMatchObject({ partnerId: 'app_2test', name: 'Ada', email: 'ada@example.com' });
  });

  it('answers a new request on a socket the stop has not closed yet, with no 503', async () => {
    const silent = await openSocket();
    const closing = timedClose(STOP_LIMIT_MS);
    await delay(50);
    silent.socket.write('GET /health HTTP/1.1\r\nHost: x\r\n\r\n');

    await Promise.all([closing, silent.closed]);
    expect(silent.received()).toMatch(/^HTTP\/1\.1 200 /);
    expect(silent.received().toLowerCase()).toContain('\r\nconnection: close');
  });

  it('closes a request that never ends its body 8 s after the stop starts', async () => {
    const held = await heldRequest();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    let closed = false;
    const closing = app.close().then(() => (closed = true));
    await delay(50);
    await vi.advanceTimersByTimeAsync(7900);
    await delay(50);
    expect(closed).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    await Promise.all([closing, held.closed]);
    expect(held.received()).toBe('');
  });
});
