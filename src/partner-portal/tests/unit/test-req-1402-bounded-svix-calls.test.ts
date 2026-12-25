// Module interface these tests import:
//
// ../../src/app.js
//   buildApp(options: { svix: PortalSvix; operatorToken: string; allowHttp: boolean; logStream?: Writable }): FastifyInstance
// ../../src/svix-api.js
//   createPortalSvix(serverUrl: string, token: string): PortalSvix, built on the svix SDK with
//   requestTimeout 5000 and numRetries 0 (ADR-0038).

import { randomBytes } from 'node:crypto';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { createServer as createTcpServer, type AddressInfo, type Server as TcpServer, type Socket } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createPortalSvix } from '../../src/svix-api.js';
import { quietLogStream } from './fake-svix.js';

const OPERATOR_TOKEN = randomBytes(24).toString('base64url');
const SVIX_TOKEN = `svix-token-${randomBytes(12).toString('hex')}`;
const BOUND_MS = 6000;
// The old client made 3 tries of 5 s each. The test waits past that, so a regression fails on the bound.
const TEST_TIMEOUT_MS = 25_000;

interface HangingListener {
  url: string;
  connections: () => number;
  requests: () => number;
}

let tcpServer: TcpServer | undefined;
let httpServer: HttpServer | undefined;
const sockets = new Set<Socket>();
const apps: FastifyInstance[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  for (const socket of sockets) socket.destroy();
  sockets.clear();
  if (tcpServer !== undefined) await new Promise<void>((resolve) => tcpServer?.close(() => resolve()));
  tcpServer = undefined;
  if (httpServer !== undefined) {
    httpServer.closeAllConnections();
    await new Promise<void>((resolve) => httpServer?.close(() => resolve()));
  }
  httpServer = undefined;
});

/** A TCP listener on an ephemeral loopback port that accepts each socket and never answers. */
async function startHangingListener(): Promise<HangingListener> {
  let connections = 0;
  let requests = 0;
  const server = createTcpServer((socket) => {
    connections += 1;
    sockets.add(socket);
    socket.on('data', (chunk: Buffer) => {
      requests += chunk.toString('latin1').match(/^[A-Z]+ \/\S* HTTP\/1\.[01]\r$/gm)?.length ?? 0;
    });
    socket.on('error', () => undefined);
    socket.on('close', () => sockets.delete(socket));
  });
  tcpServer = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, connections: () => connections, requests: () => requests };
}

/** A Svix stand-in that answers every request with 500 and counts them. */
async function startFailingSvix(): Promise<{ url: string; requests: () => number }> {
  let requests = 0;
  const server = createHttpServer((_request, response) => {
    requests += 1;
    response.writeHead(500, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ code: 'server_error', detail: 'Internal error' }));
  });
  httpServer = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, requests: () => requests };
}

describe('req-1402-bounded-svix-calls: portal Svix client', () => {
  it(
    'AC-2: a hung Svix gives POST /v1/partners a 502 UPSTREAM_ERROR within 6 s after one request',
    async () => {
      const listener = await startHangingListener();
      const app = buildApp({
        svix: createPortalSvix(listener.url, SVIX_TOKEN),
        operatorToken: OPERATOR_TOKEN,
        allowHttp: false,
        logStream: quietLogStream(),
      });
      apps.push(app);

      const started = Date.now();
      const res = await app.inject({
        method: 'POST',
        url: '/v1/partners',
        headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
        payload: { name: 'Acme' },
      });
      const elapsed = Date.now() - started;

      expect(res.statusCode).toBe(502);
      expect((res.json() as { error: { code: string } }).error.code).toBe('UPSTREAM_ERROR');
      expect(elapsed).toBeLessThan(BOUND_MS);
      expect(listener.connections()).toBe(1);
      expect(listener.requests()).toBe(1);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'AC-3: a Svix 500 on getApplication gets no SDK retry',
    async () => {
      const svix = await startFailingSvix();
      const port = createPortalSvix(svix.url, SVIX_TOKEN);

      await expect(port.getApplication('app_123')).rejects.toBeDefined();
      expect(svix.requests()).toBe(1);
    },
    TEST_TIMEOUT_MS,
  );
});

/** A Svix stand-in that never ends its application pages. `next` gives the iterator for page n. */
async function startEndlessPages(next: (page: number) => string): Promise<{ url: string; requests: () => number }> {
  let requests = 0;
  const server = createHttpServer((request, response) => {
    requests += 1;
    request.resume();
    const app = { id: `app_${requests}`, name: 'n', uid: null, rateLimit: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', metadata: {} };
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ data: [app], done: false, iterator: next(requests) }));
  });
  httpServer = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, requests: () => requests };
}

describe('req-1402-bounded-svix-calls: portal page loop', () => {
  it('a repeated iterator gives GET /v1/partners a 502 UPSTREAM_ERROR after two pages', async () => {
    const svix = await startEndlessPages(() => 'same');
    const app = buildApp({
      svix: createPortalSvix(svix.url, SVIX_TOKEN),
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      logStream: quietLogStream(),
    });
    apps.push(app);

    const res = await app.inject({ method: 'GET', url: '/v1/partners', headers: { authorization: `Bearer ${OPERATOR_TOKEN}` } });

    expect(res.statusCode).toBe(502);
    expect((res.json() as { error: { code: string } }).error.code).toBe('UPSTREAM_ERROR');
    expect(svix.requests()).toBe(2);
  });

  it(
    'listApplications stops after 1000 pages',
    async () => {
      const svix = await startEndlessPages((page) => `it_${page}`);
      const port = createPortalSvix(svix.url, SVIX_TOKEN);

      await expect(port.listApplications()).rejects.toThrow(/1000 pages/);
      expect(svix.requests()).toBe(1000);
    },
    TEST_TIMEOUT_MS,
  );
});
