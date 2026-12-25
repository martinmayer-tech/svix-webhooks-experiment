// REQ-1402: the dispatcher Svix client makes one try per SDK call, bounded at 5 s (ADR-0038).
//
// ../../src/svix-api.js
//   createSvixApis(serverUrl: string, token: string): SvixApis

import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { createServer as createTcpServer, type AddressInfo, type Server as TcpServer, type Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createSvixApis } from '../../src/svix-api.js';

const TOKEN = 'testsk_not_a_secret';
const EVENT_ID = '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77';
const MESSAGE = {
  eventType: 'product.deleted',
  eventId: EVENT_ID,
  payload: {
    id: EVENT_ID,
    type: 'product.deleted',
    occurredAt: '2026-12-12T03:00:00.000Z',
    data: { id: '3f1c9a52-7b1e-4d2a-9c3b-5e6f7a8b9c0d' },
  },
} as never;
const REQUEST_LINE = /^(GET|POST|PUT|PATCH|DELETE) \//gm;

let closers: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const close of closers) await close();
  closers = [];
});

function urlOf(server: TcpServer | HttpServer): string {
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A TCP listener that accepts each socket, reads its bytes, and never answers. */
async function hungListener(): Promise<{ url: string; connections: () => number; requests: () => number }> {
  const sockets: Socket[] = [];
  let received = '';
  const server = createTcpServer((socket) => {
    sockets.push(socket);
    socket.on('data', (chunk: Buffer) => {
      received += chunk.toString('latin1');
    });
    socket.on('error', () => undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(
    () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  );
  return {
    url: urlOf(server),
    connections: () => sockets.length,
    requests: () => received.match(REQUEST_LINE)?.length ?? 0,
  };
}

/** A stand-in Svix that answers every request with 500. */
async function failingSvix(): Promise<{ url: string; requests: () => number }> {
  let count = 0;
  const server = createHttpServer((request, response) => {
    count += 1;
    request.resume();
    response.writeHead(500, { 'content-type': 'application/json' }).end('{"code":"internal","detail":"down"}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
  return { url: urlOf(server), requests: () => count };
}

describe('req-1402-bounded-svix-calls: dispatcher', () => {
  it(
    'req-1402-bounded-svix-calls: AC-1 a hung Svix fails createMessage within 6 s after one request',
    async () => {
      const listener = await hungListener();
      const svix = createSvixApis(listener.url, TOKEN);

      const started = Date.now();
      const outcome = await svix.messages.createMessage('app_1', MESSAGE, EVENT_ID).then(
        () => 'resolved',
        () => 'rejected',
      );
      const elapsed = Date.now() - started;

      expect(outcome).toBe('rejected');
      expect(elapsed).toBeLessThan(6000);
      expect(listener.connections()).toBe(1);
      expect(listener.requests()).toBe(1);
    },
    20_000,
  );

  it('req-1402-bounded-svix-calls: AC-3 a Svix 500 gets no SDK retry', async () => {
    const standIn = await failingSvix();
    const svix = createSvixApis(standIn.url, TOKEN);

    await expect(svix.messages.createMessage('app_1', MESSAGE, EVENT_ID)).rejects.toBeDefined();

    expect(standIn.requests()).toBe(1);
  });
});

/** A stand-in Svix that never ends its application pages. `next` gives the iterator for page n. */
async function endlessPages(next: (page: number) => string): Promise<{ url: string; requests: () => number }> {
  let count = 0;
  const server = createHttpServer((request, response) => {
    count += 1;
    request.resume();
    const app = { id: `app_${count}`, name: 'n', uid: null, rateLimit: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', metadata: {} };
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: [app], done: false, iterator: next(count) }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(
    () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  );
  return { url: urlOf(server), requests: () => count };
}

describe('req-1402-bounded-svix-calls: dispatcher page loop', () => {
  it('req-1402-bounded-svix-calls: a repeated iterator ends listApplicationIds with an error', async () => {
    const standIn = await endlessPages(() => 'same');
    const svix = createSvixApis(standIn.url, TOKEN);

    await expect(svix.messages.listApplicationIds()).rejects.toThrow(/iterator/);

    expect(standIn.requests()).toBe(2);
  });

  it(
    'req-1402-bounded-svix-calls: listApplicationIds stops after 1000 pages',
    async () => {
      const standIn = await endlessPages((page) => `it_${page}`);
      const svix = createSvixApis(standIn.url, TOKEN);

      await expect(svix.messages.listApplicationIds()).rejects.toThrow(/1000 pages/);

      expect(standIn.requests()).toBe(1000);
    },
    30_000,
  );
});
