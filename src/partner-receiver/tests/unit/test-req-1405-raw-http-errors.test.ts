// REQ-1405 receiver part: malformed raw HTTP gets 400 VALIDATION_ERROR in the receiver envelope,
// with nosniff and Connection close, and no echo of the request (ADR-0039). Each test sends raw
// bytes over a socket to an app on an ephemeral loopback port.

import { randomBytes } from 'node:crypto';
import { connect, type AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { answerClientError, buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

const BODY = '{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}';
const BIG_HEADER = 'a'.repeat(20000);

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function listeningReceiver(lines: string[] = []): Promise<number> {
  const settings = loadSettings({
    RECEIVER_SIGNING_SECRET: `whsec_${randomBytes(24).toString('base64')}`,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
  });
  const logger = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(...chunk.toString('utf8').split('\n').filter((line) => line !== ''));
      done();
    },
  });
  const app = buildApp({ settings, logger });
  apps.push(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  return (app.server.address() as AddressInfo).port;
}

/** Sends raw bytes and resolves with everything the server sent before it closed the socket. */
function rawRequest(port: number, data: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1');
    let out = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`no close after ${out.length} bytes`));
    }, 3000);
    socket.on('data', (chunk) => (out += chunk.toString('latin1')));
    socket.on('close', () => {
      clearTimeout(timer);
      resolve(out);
    });
    socket.on('error', () => undefined);
    socket.on('connect', () => socket.write(data));
  });
}

interface RawReply {
  statusLine: string;
  headers: Record<string, string>;
  body: string;
}

function parseReply(raw: string): RawReply {
  const [head = '', ...rest] = raw.split('\r\n\r\n');
  const [statusLine = '', ...headerLines] = head.split('\r\n');
  const headers: Record<string, string> = {};
  for (const line of headerLines) {
    const colon = line.indexOf(':');
    headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
  }
  return { statusLine, headers, body: rest.join('\r\n\r\n') };
}

const RAW_CASES: [string, string, string[]][] = [
  ['a bad request line', 'GET /health HTTP/9.9 extra\r\nHost: x\r\n\r\n', ['HTTP/9.9', 'extra']],
  ['a header name with byte 0x01', 'GET /health HTTP/1.1\r\nHost: x\r\nX\u0001Y: 1\r\n\r\n', ['X\u0001Y']],
  ['a 20000-byte header', `GET /health HTTP/1.1\r\nHost: x\r\nX-Big: ${BIG_HEADER}\r\n\r\n`, ['X-Big', 'aaaa']],
  [
    'Transfer-Encoding with Content-Length',
    'POST /health HTTP/1.1\r\nHost: x\r\nContent-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n',
    ['chunked'],
  ],
  [
    'a POST /webhooks with a bad chunk',
    'POST /webhooks HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\nContent-Type: application/json\r\n\r\nzz\r\n\r\n',
    ['zz'],
  ],
  // This case reaches routing, so its log holds the route, never raw bytes. Only the body is checked.
  ['an HTTP/1.1 request with no Host', 'GET /health HTTP/1.1\r\n\r\n', []],
];

describe('req-1405-raw-http-errors: receiver raw HTTP errors', () => {
  it.each(RAW_CASES)('answers %s with 400 in the receiver envelope', async (_label, data, echoes) => {
    const lines: string[] = [];
    const port = await listeningReceiver(lines);
    const reply = parseReply(await rawRequest(port, data));

    expect(reply.statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['connection']).toBe('close');
    expect(reply.headers['content-length']).toBe(String(Buffer.byteLength(reply.body)));
    expect(reply.body).toBe(BODY);
    expect(reply.body).not.toContain('health');
    for (const echo of echoes) {
      expect(reply.body).not.toContain(echo);
      expect(lines.join('\n')).not.toContain(echo);
    }
  });

  it('still answers a well-formed HTTP/1.0 request with no Host', async () => {
    const port = await listeningReceiver();
    const reply = parseReply(await rawRequest(port, 'GET /health HTTP/1.0\r\n\r\n'));

    expect(reply.statusLine).toBe('HTTP/1.1 200 OK');
    expect(reply.body).toBe('{"status":"ok"}');
  });
});

interface FakeSocket {
  writable: boolean;
  destroyed: boolean;
  writes: number;
  destroys: number;
}

function fakeSocket(writable: boolean): FakeSocket & Duplex {
  const socket = {
    writable,
    destroyed: false,
    writes: 0,
    destroys: 0,
    write() {
      socket.writes += 1;
      return true;
    },
    destroy() {
      socket.destroys += 1;
      socket.destroyed = true;
      return socket;
    },
  };
  return socket as unknown as FakeSocket & Duplex;
}

function clientError(code: string): Error & { code: string } {
  return Object.assign(new Error('client error'), { code });
}

describe('req-1405-raw-http-errors: receiver handler on a broken socket', () => {
  it.each(['ECONNRESET', 'HPE_INVALID_METHOD'])('sends nothing and destroys once for %s', (code) => {
    const socket = fakeSocket(false);

    expect(() => answerClientError(clientError(code), socket)).not.toThrow();
    expect(socket.writes).toBe(0);
    expect(socket.destroys).toBe(1);
  });

  it('sends nothing on ECONNRESET even when the socket looks writable', () => {
    const socket = fakeSocket(true);

    answerClientError(clientError('ECONNRESET'), socket);
    expect(socket.writes).toBe(0);
    expect(socket.destroys).toBe(1);
  });

  it('never throws when the write itself throws', () => {
    const socket = fakeSocket(true);
    socket.write = () => {
      throw new Error('write after end');
    };

    expect(() => answerClientError(clientError('HPE_INVALID_METHOD'), socket)).not.toThrow();
    expect(socket.destroys).toBe(1);
  });
});
