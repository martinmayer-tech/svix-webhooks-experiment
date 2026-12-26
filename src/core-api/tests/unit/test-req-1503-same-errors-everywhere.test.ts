// REQ-1503 core-api part: malformed raw HTTP gets 400 VALIDATION_ERROR in the core-api envelope, with
// nosniff and Connection close, and no echo of the request (ADR-0043). Each test sends raw bytes over
// a socket to an app on an ephemeral loopback port.

import { randomUUID } from 'node:crypto';
import { connect, type AddressInfo } from 'node:net';
import { Writable, type Duplex } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { answerClientError, buildApp } from '../../src/app.js';

const BODY = '{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}';
const API_KEY = randomUUID();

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

function parseReply(raw: string) {
  const [head = '', ...rest] = raw.split('\r\n\r\n');
  const [statusLine = '', ...headerLines] = head.split('\r\n');
  const headers: Record<string, string> = {};
  for (const line of headerLines) {
    const colon = line.indexOf(':');
    headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
  }
  return { statusLine, headers, body: rest.join('\r\n\r\n') };
}

// Each row holds a label, the raw request, and the bytes that no reply and no log line may hold.
const RAW_CASES: [string, string, string[]][] = [
  ['a bad request line', 'GARBAGE-MARKER\r\n\r\n', ['GARBAGE']],
  ['a bad header byte', 'GET /health HTTP/1.1\r\nHost: x\r\nX\u0001Y: 1\r\n\r\n', ['X\u0001Y']],
  ['a 20000-byte header', `GET /health HTTP/1.1\r\nHost: x\r\nX-Big: ${'a'.repeat(20000)}\r\n\r\n`, ['X-Big', 'aaaa']],
  [
    'a bad chunk',
    'POST /api/v1/customers HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n' +
      `x-api-key: ${API_KEY}\r\nContent-Type: application/json\r\n\r\nzz-marker\r\n\r\n`,
    ['zz-marker', API_KEY],
  ],
  ['a public route with no Host', 'GET /health HTTP/1.1\r\n\r\n', []],
  ['a protected route with no Host and no key', 'GET /api/v1/products HTTP/1.1\r\n\r\n', []],
  ['an unknown route with no Host', 'GET /nope HTTP/1.1\r\n\r\n', []],
];

describe('req-1503-same-errors-everywhere: core-api raw HTTP errors', () => {
  let app: FastifyInstance;
  let port: number;
  let log: string;

  beforeEach(async () => {
    log = '';
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        log += chunk.toString('utf8');
        done();
      },
    });
    app = await buildApp({ apiKeys: [API_KEY], logger: { stream } });
    await app.listen({ port: 0, host: '127.0.0.1' });
    port = (app.server.address() as AddressInfo).port;
  });

  afterEach(async () => {
    await app.close();
  });

  it.each(RAW_CASES)('AC-1: answers %s with 400 in the envelope', async (_label, data, echoes) => {
    const reply = parseReply(await rawRequest(port, data));

    expect(reply.statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['connection']).toBe('close');
    expect(reply.headers['content-length']).toBe(String(Buffer.byteLength(reply.body)));
    expect(reply.body).toBe(BODY);
    for (const echo of echoes) expect(log).not.toContain(echo);
  });

  it('AC-3: keeps the reply to an HTTP/1.0 request with no Host', async () => {
    const reply = parseReply(await rawRequest(port, 'GET /health HTTP/1.0\r\n\r\n'));
    expect(reply.statusLine).toBe('HTTP/1.1 200 OK');
    expect(reply.body).toBe('{"status":"ok"}');
  });

  it('AC-3: keeps the 401 for a request with a Host and no key', async () => {
    const raw = 'GET /api/v1/products HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n';
    const reply = parseReply(await rawRequest(port, raw));
    expect(reply.statusLine).toBe('HTTP/1.1 401 Unauthorized');
  });
});

describe('req-1503-same-errors-everywhere: core-api handler on a broken socket', () => {
  function fakeSocket(writable: boolean, write: () => boolean = () => true) {
    const calls = { writes: 0, destroys: 0 };
    const socket = {
      writable,
      destroyed: false,
      write: () => {
        calls.writes += 1;
        return write();
      },
      destroy: () => {
        calls.destroys += 1;
      },
    };
    return { calls, socket: socket as unknown as Duplex };
  }
  const clientError = (code: string) => Object.assign(new Error('client error'), { code });

  it.each([
    ['HPE_INVALID_METHOD', false],
    ['ECONNRESET', false],
    ['ECONNRESET', true],
  ])('AC-3: writes nothing and destroys the socket for %s with writable %s', (code, writable) => {
    const { calls, socket } = fakeSocket(writable);
    expect(() => answerClientError(clientError(code), socket)).not.toThrow();
    expect(calls).toEqual({ writes: 0, destroys: 1 });
  });

  it('AC-3: never throws when the write itself throws', () => {
    const { calls, socket } = fakeSocket(true, () => {
      throw new Error('write after end');
    });
    expect(() => answerClientError(clientError('HPE_INVALID_METHOD'), socket)).not.toThrow();
    expect(calls.destroys).toBe(1);
  });
});
