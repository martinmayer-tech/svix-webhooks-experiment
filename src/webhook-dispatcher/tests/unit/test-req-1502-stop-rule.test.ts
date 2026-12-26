// REQ-1502: the stop rule counts what each socket still owes (ADR-0041, S-002 to S-004).
// Each service holds the same copy of the rule and of this test.

import { connect, type AddressInfo, type Socket } from 'node:net';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { addStopRule } from '../../src/stop-rule.js';

const FAST = 'GET /fast HTTP/1.1\r\nHost: x\r\n\r\n';
const WRITE = 'POST /write HTTP/1.1\r\nHost: x\r\nContent-Length: 0\r\n\r\n';

const sockets: Socket[] = [];
const openApps: FastifyInstance[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  for (const app of openApps.splice(0)) await app.close();
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function listen(): Promise<{ app: FastifyInstance; port: number; writes: () => number }> {
  const app = Fastify({ return503OnClosing: false });
  addStopRule(app);
  let count = 0;
  app.get('/fast', async () => ({ ok: true }));
  app.post('/write', async () => {
    await pause(100);
    return { write: ++count };
  });
  openApps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  return { app, port: (app.server.address() as AddressInfo).port, writes: () => count };
}

async function open(port: number): Promise<{ socket: Socket; replies: () => string[] }> {
  const socket = connect(port, '127.0.0.1');
  sockets.push(socket);
  let text = '';
  socket.on('data', (chunk: Buffer) => (text += chunk.toString()));
  socket.on('error', () => undefined);
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  return { socket, replies: () => text.split(/(?=HTTP\/1\.1 )/).filter((part) => part !== '') };
}

async function timeClose(app: FastifyInstance): Promise<number> {
  const start = performance.now();
  await app.close();
  return performance.now() - start;
}

describe('REQ-1502: the stop rule', () => {
  it('stops in time after a client resets a socket with unsent pipelined replies', async () => {
    const { app, port } = await listen();
    const { socket } = await open(port);
    socket.write(FAST.repeat(50));
    socket.resetAndDestroy();
    await pause(100);
    await open(port);

    expect(await timeClose(app)).toBeLessThan(2000);
  });

  it('answers every pipelined write, and closes the socket with the last reply', async () => {
    const { app, port, writes } = await listen();
    const before = await open(port);
    before.socket.write(WRITE.repeat(3));
    const during = await open(port);
    await pause(30);
    const closing = timeClose(app);
    during.socket.write(WRITE.repeat(3));

    expect(await closing).toBeLessThan(2000);
    await expect.poll(() => before.replies().length + during.replies().length).toBe(6);
    expect(writes()).toBe(6);
    for (const { replies } of [before, during]) {
      expect(replies().map((reply) => /connection: close/i.test(reply))).toEqual([false, false, true]);
    }
  });

  it('closes a socket that gets a router error during a stop', async () => {
    const { app, port } = await listen();
    const { socket, replies } = await open(port);
    const closing = timeClose(app);
    const sender = setInterval(() => {
      if (!socket.destroyed) socket.write('GET /%zz HTTP/1.1\r\nHost: x\r\n\r\n');
    }, 100);

    try {
      expect(await closing).toBeLessThan(2000);
    } finally {
      clearInterval(sender);
    }
    // The client can read the reply after the server has closed.
    await expect.poll(() => replies().length).toBe(1);
    expect(replies()[0]).toMatch(/connection: close/i);
  });

  it('adds no listener for each request on a keep-alive socket', async () => {
    const { app, port } = await listen();
    let served: Socket | undefined;
    app.server.once('connection', (socket: Socket) => (served = socket));
    const { socket, replies } = await open(port);
    const counts: (number | undefined)[] = [];
    for (let sent = 1; sent <= 20; sent += 1) {
      socket.write(FAST);
      await expect.poll(() => replies().length).toBe(sent);
      counts.push(served?.listenerCount('close'));
    }

    expect(counts[0]).toBeGreaterThan(0);
    expect(counts.at(-1)).toBe(counts[0]);
  });

  it('leaves a keep-alive reply alone when no stop runs', async () => {
    const { port } = await listen();
    const { socket, replies } = await open(port);
    socket.write(FAST);
    await expect.poll(() => replies().length).toBe(1);
    socket.write(FAST);
    await expect.poll(() => replies().length).toBe(2);

    expect(replies().join('')).not.toMatch(/connection: close/i);
  });
});
