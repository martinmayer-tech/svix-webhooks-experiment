// REQ-1405 (BFF part): Node's HTTP parser fails some requests before Fastify routes them. The BFF
// `clientErrorHandler` answers each with 400 in the BFF error envelope, with nosniff (ADR-0039).

import { connect, type AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const RECEIVER_URL = 'https://receiver.test:3300';
const ORIGIN = 'https://site.test';
const ENVELOPE = '{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}';
const BIG_HEADER = 'q'.repeat(20000);

const RAW_REQUESTS: [string, string, string[]][] = [
  ['a bad request line', 'GET /health HTTP/9.9 extra\r\nHost: x\r\n\r\n', ['HTTP/9.9', 'extra']],
  ['a header name with byte 0x01', 'GET /health HTTP/1.1\r\nHost: x\r\nX\u0001Y: 1\r\n\r\n', ['X\u0001Y']],
  ['a 20000-byte header', `GET /health HTTP/1.1\r\nHost: x\r\nX-Big: ${BIG_HEADER}\r\n\r\n`, ['qqqq', 'X-Big']],
  [
    'Transfer-Encoding with Content-Length',
    'POST /health HTTP/1.1\r\nHost: x\r\nContent-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n',
    ['chunked'],
  ],
  [
    'a bad chunk',
    'POST /v1/webhooks HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\nContent-Type: application/json\r\n\r\nzz\r\n\r\n',
    ['zz'],
  ],
  ['no Host header', 'GET /health HTTP/1.1\r\n\r\n', ['/health']],
];

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function newBff(): FastifyInstance {
  const settings = loadSettings({
    RECEIVER_URL,
    RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
    BFF_ALLOWED_ORIGIN: ORIGIN,
  });
  const app = signedIn(buildApp({ settings, logger: false, fetch: async () => new Response('{}', { status: 500 }) }));
  openApps.push(app);
  return app;
}

async function listenBff(): Promise<number> {
  const app = newBff();
  await app.listen({ port: 0, host: '127.0.0.1' });
  return (app.server.address() as AddressInfo).port;
}

/** Sends raw bytes on a fresh socket and resolves with all bytes the BFF sends before it closes. */
function sendRaw(port: number, data: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1');
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('no close within 3 s'));
    }, 3000);
    socket.on('data', (chunk: Buffer) => chunks.push(chunk));
    socket.on('error', () => undefined);
    socket.on('close', () => {
      clearTimeout(timer);
      resolve(Buffer.concat(chunks).toString('latin1'));
    });
    socket.on('connect', () => socket.write(data));
  });
}

function parseReply(raw: string) {
  const split = raw.indexOf('\r\n\r\n');
  const head = raw.slice(0, split).split('\r\n');
  const headers = new Map<string, string>();
  for (const line of head.slice(1)) {
    const colon = line.indexOf(':');
    headers.set(line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim());
  }
  return { statusLine: head[0], headers, body: raw.slice(split + 4) };
}

describe('req-1405-raw-http-errors: BFF raw HTTP errors', () => {
  it.each(RAW_REQUESTS)('AC-2: answers %s with 400 in the BFF envelope', async (_label, data, forbidden) => {
    const port = await listenBff();
    const reply = parseReply(await sendRaw(port, data));

    expect(reply.statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(reply.headers.get('x-content-type-options')).toBe('nosniff');
    expect(reply.headers.get('connection')).toBe('close');
    expect(reply.headers.get('content-length')).toBe(String(Buffer.byteLength(ENVELOPE)));
    expect(reply.headers.has('access-control-allow-origin')).toBe(false);
    expect(reply.body).toBe(ENVELOPE);
    for (const part of forbidden) expect(reply.body).not.toContain(part);
  });

  it('AC-2: a well-formed request on the same port still reaches the route', async () => {
    const port = await listenBff();
    const reply = parseReply(await sendRaw(port, 'GET /health HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));

    expect(reply.statusLine).toBe('HTTP/1.1 200 OK');
    expect(reply.body).toBe('{"status":"ok"}');
  });

  it('AC-3: a socket that cannot take a write gets no write and one destroy, and no throw', async () => {
    const app = newBff();
    await app.ready();
    const calls = { writes: 0, destroys: 0 };
    const socket = {
      writable: false,
      destroyed: false,
      write: () => {
        calls.writes += 1;
        return true;
      },
      end: () => {
        calls.writes += 1;
      },
      destroy: () => {
        calls.destroys += 1;
      },
    };
    const reset = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });
    const parse = Object.assign(new Error('Parse Error'), { code: 'HPE_INVALID_METHOD' });

    expect(() => app.server.emit('clientError', reset, socket)).not.toThrow();
    expect(calls).toEqual({ writes: 0, destroys: 1 });
    expect(() => app.server.emit('clientError', parse, socket)).not.toThrow();
    expect(calls).toEqual({ writes: 0, destroys: 2 });
  });

  it('AC-3: a writable socket meeting ECONNRESET gets no write and one destroy', async () => {
    const app = newBff();
    await app.ready();
    const calls = { writes: 0, destroys: 0 };
    const socket = {
      writable: true,
      destroyed: false,
      write: () => {
        calls.writes += 1;
        return true;
      },
      destroy: () => {
        calls.destroys += 1;
      },
    };
    const reset = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });

    expect(() => app.server.emit('clientError', reset, socket)).not.toThrow();
    expect(calls).toEqual({ writes: 0, destroys: 1 });
  });
});
