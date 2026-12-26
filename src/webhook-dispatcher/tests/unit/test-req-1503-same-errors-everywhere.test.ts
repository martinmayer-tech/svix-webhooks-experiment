// REQ-1503: the dispatcher answers malformed raw HTTP with 400 in its envelope, with nosniff, and no echo.
//
// ../../src/app.js
//   buildApp(options?: AppOptions): FastifyInstance
//   answerClientError(error: Error & { code?: string }, socket: ClientSocket): void

import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { answerClientError, buildApp } from '../../src/app.js';

const BODY = '{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}';
const HEADER_BYTES = 'q'.repeat(20000);

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function listen(): Promise<number> {
  app = buildApp({ logger: false });
  await app.listen({ port: 0, host: '127.0.0.1' });
  return (app.server.address() as AddressInfo).port;
}

/** Sends raw bytes on a fresh socket and returns all the bytes the server sends back. */
function sendRaw(port: number, request: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1');
    const chunks: Buffer[] = [];
    socket.on('data', (chunk: Buffer) => chunks.push(chunk));
    // A server that answers before it reads every byte may reset the socket. The reply still counts.
    socket.on('error', () => undefined);
    socket.on('close', () => resolve(Buffer.concat(chunks).toString('latin1')));
    socket.on('connect', () => socket.write(request));
  });
}

interface RawReply {
  statusLine: string;
  headers: Record<string, string>;
  body: string;
}

function parseReply(raw: string): RawReply {
  const [head = '', ...rest] = raw.split('\r\n\r\n');
  const [statusLine = '', ...lines] = head.split('\r\n');
  const headers: Record<string, string> = {};
  for (const line of lines) {
    const colon = line.indexOf(':');
    headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
  }
  return { statusLine, headers, body: rest.join('\r\n\r\n') };
}

const RAW_REQUESTS: [string, string][] = [
  ['a bad request line', 'GET /health HTTP/9.9 extra\r\nHost: x\r\n\r\n'],
  ['a header with byte 0x01', 'GET /health HTTP/1.1\r\nHost: x\r\nX\u0001Y: 1\r\n\r\n'],
  ['a 20000-byte header', `GET /health HTTP/1.1\r\nHost: x\r\nX-Big: ${HEADER_BYTES}\r\n\r\n`],
  ['a bad chunk', 'POST /health HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n\r\n'],
];

describe('req-1503-same-errors-everywhere: AC-1 the dispatcher answers raw HTTP errors in its envelope', () => {
  it.each(RAW_REQUESTS)('req-1503-same-errors-everywhere: AC-1 %s gets 400 VALIDATION_ERROR with nosniff', async (_label, request) => {
    const port = await listen();
    const reply = parseReply(await sendRaw(port, request));

    expect(reply.statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['connection']).toBe('close');
    expect(reply.headers['content-length']).toBe(String(Buffer.byteLength(BODY)));
    expect(reply.body).toBe(BODY);
    for (const echo of ['HTTP/9.9', 'extra', '\u0001', 'X-Big', 'qqqq', 'zz']) {
      expect(reply.body).not.toContain(echo);
    }
  });

  it('req-1503-same-errors-everywhere: AC-1 an HTTP/1.1 request with no Host gets 400 VALIDATION_ERROR with nosniff', async () => {
    const port = await listen();
    const reply = parseReply(await sendRaw(port, 'GET /health HTTP/1.1\r\n\r\n'));
    expect(reply.statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['connection']).toBe('close');
    expect(reply.body).toBe(BODY);
  });

  it('req-1503-same-errors-everywhere: AC-1 no log line holds the bytes of a refused request', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    app = buildApp({ logger: { level: 'trace', stream } });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const { port } = app.server.address() as AddressInfo;
    for (const [, request] of RAW_REQUESTS) await sendRaw(port, request);
    await sendRaw(port, 'GET /raw-marker HTTP/1.1\r\n\r\n');

    for (const echo of ['HTTP/9.9', '\\u0001', 'X-Big', 'qqqq', 'raw-marker']) {
      expect(lines.join('')).not.toContain(echo);
    }
  });

  it('req-1503-same-errors-everywhere: AC-1 an unknown path with no Host gets the 400, and HTTP/1.0 needs no Host', async () => {
    const port = await listen();
    expect(parseReply(await sendRaw(port, 'GET /nope HTTP/1.1\r\n\r\n')).statusLine).toBe('HTTP/1.1 400 Bad Request');
    expect(parseReply(await sendRaw(port, 'GET /health HTTP/1.0\r\n\r\n')).statusLine).toBe('HTTP/1.1 200 OK');
  });

  it('req-1503-same-errors-everywhere: AC-1 a well-formed request on the same app still gets its route', async () => {
    const port = await listen();
    const reply = parseReply(await sendRaw(port, 'GET /health HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));
    expect(reply.statusLine).toBe('HTTP/1.1 200 OK');
    expect(reply.body).toBe('{"status":"ok"}');
  });
});

describe('req-1503-same-errors-everywhere: AC-3 a broken socket gets no reply and no throw', () => {
  function fakeSocket(writable: boolean) {
    const socket = {
      writable,
      writes: [] as string[],
      destroys: 0,
      write(chunk: string) {
        socket.writes.push(chunk);
        return true;
      },
      destroy() {
        socket.destroys += 1;
      },
    };
    return socket;
  }

  function codeError(code: string): Error & { code: string } {
    return Object.assign(new Error('client error'), { code });
  }

  it.each(['ECONNRESET', 'HPE_INVALID_METHOD'])('req-1503-same-errors-everywhere: AC-3 %s on a socket that cannot write', (code) => {
    const socket = fakeSocket(false);
    expect(() => answerClientError(codeError(code), socket)).not.toThrow();
    expect(socket.writes).toEqual([]);
    expect(socket.destroys).toBe(1);
  });

  it('req-1503-same-errors-everywhere: AC-3 ECONNRESET on a writable socket gets no reply', () => {
    const socket = fakeSocket(true);
    expect(() => answerClientError(codeError('ECONNRESET'), socket)).not.toThrow();
    expect(socket.writes).toEqual([]);
    expect(socket.destroys).toBe(1);
  });

  it('req-1503-same-errors-everywhere: AC-3 a write that throws still ends in one destroy', () => {
    const socket = fakeSocket(true);
    socket.write = () => {
      throw new Error('write after end');
    };
    expect(() => answerClientError(codeError('HPE_INVALID_METHOD'), socket)).not.toThrow();
    expect(socket.destroys).toBe(1);
  });

  it('req-1503-same-errors-everywhere: AC-3 a parse error on a writable socket gets one reply and one destroy', () => {
    const socket = fakeSocket(true);
    answerClientError(codeError('HPE_HEADER_OVERFLOW'), socket);
    expect(socket.writes).toHaveLength(1);
    expect(socket.writes[0]).toMatch(/^HTTP\/1\.1 400 Bad Request\r\n/);
    expect(socket.writes[0]?.endsWith(`\r\n\r\n${BODY}`)).toBe(true);
    expect(socket.destroys).toBe(1);
  });
});
