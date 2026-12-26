// REQ-1503 (portal part): raw HTTP errors get the portal envelope with nosniff (ADR-0039), and an
// unknown route gets 404 before the body parser runs (ADR-0043).

import { connect, type AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const ENVELOPE = '{"error":{"code":"VALIDATION_ERROR","message":"The request cannot be read."}}';
const NOT_FOUND_BODY = { error: { code: 'NOT_FOUND', message: 'The route does not exist.' } };
const JSON_TYPE = { 'content-type': 'application/json' };

// [label, raw request, a marker the reply and the log must not hold]
const RAW_REQUESTS: [string, string, string][] = [
  ['a bad request line', 'GARBAGE-MARKER\r\n\r\n', 'GARBAGE-MARKER'],
  ['a header name with byte 0x01', 'GET /health HTTP/1.1\r\nHost: x\r\nX\u0001Marker: 1\r\n\r\n', 'Marker'],
  ['a 20000-byte header', `GET /health HTTP/1.1\r\nHost: x\r\nX-Big: ${'q'.repeat(20000)}\r\n\r\n`, 'qqqq'],
  [
    'a bad chunk',
    `POST /v1/partners HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${OPERATOR_TOKEN}\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\nzz-marker\r\n\r\n`,
    'zz-marker',
  ],
  ['no Host header', 'GET /health HTTP/1.1\r\nX-Note: host-marker\r\n\r\n', 'host-marker'],
];

let app: FastifyInstance;
let log: string;

beforeEach(() => {
  log = '';
  const logStream = new Writable({
    write(chunk, _encoding, done) {
      log += String(chunk);
      done();
    },
  });
  app = buildApp({ svix: createFakeSvix(), operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream });
});

afterEach(async () => {
  await app.close();
});

/** Sends raw bytes on a fresh socket and resolves with every byte the portal sends before it closes. */
async function sendRaw(data: string): Promise<{ status: string | undefined; headers: Map<string, string>; body: string }> {
  await app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = app.server.address() as AddressInfo;
  const raw = await new Promise<string>((resolve, reject) => {
    const socket = connect(port, '127.0.0.1');
    let text = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('the portal did not close the socket within 3 s'));
    }, 3000);
    socket.on('data', (chunk: Buffer) => (text += chunk.toString('latin1')));
    socket.on('error', () => undefined);
    socket.on('close', () => {
      clearTimeout(timer);
      resolve(text);
    });
    socket.on('connect', () => socket.write(data));
  });
  const split = raw.indexOf('\r\n\r\n');
  const [status, ...lines] = raw.slice(0, split).split('\r\n');
  const headers = new Map(
    lines.map((line) => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]),
  );
  return { status, headers, body: raw.slice(split + 4) };
}

describe('req-1503-same-errors-everywhere: raw HTTP errors come in the portal envelope', () => {
  it.each(RAW_REQUESTS)('AC-1: answers %s with 400', async (_label, data, marker) => {
    const reply = await sendRaw(data);

    expect(reply.status).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(reply.headers.get('x-content-type-options')).toBe('nosniff');
    expect(reply.headers.get('connection')).toBe('close');
    expect(reply.headers.get('content-length')).toBe(String(Buffer.byteLength(ENVELOPE)));
    expect(reply.body).toBe(ENVELOPE);
    expect(log).not.toContain(marker);
    expect(log).not.toContain(OPERATOR_TOKEN);
  });

  it('AC-1: an unknown route with no Host header gets the 400, not 404', async () => {
    const reply = await sendRaw('GET /nope HTTP/1.1\r\n\r\n');
    expect(reply.status).toBe('HTTP/1.1 400 Bad Request');
    expect(reply.body).toBe(ENVELOPE);
  });

  it('AC-1: an HTTP/1.0 request with no Host header still reaches its route', async () => {
    const reply = await sendRaw('GET /health HTTP/1.0\r\n\r\n');
    expect(reply.status).toBe('HTTP/1.1 200 OK');
    expect(reply.body).toBe('{"status":"ok"}');
  });
});

describe('req-1503-same-errors-everywhere: an unknown route gets 404 for any body', () => {
  it.each([
    ['a broken JSON body', '{bad'],
    ['an empty JSON body', ''],
    ['a 2 MB body', `"${'a'.repeat(2_000_000)}"`],
  ])('AC-2: %s', async (_label, payload) => {
    const reply = await app.inject({ method: 'POST', url: '/v1/nope', headers: JSON_TYPE, payload });
    expect(reply.statusCode).toBe(404);
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.json()).toEqual(NOT_FOUND_BODY);
  });

  it('AC-2: a body type the portal does not read', async () => {
    const reply = await app.inject({ method: 'POST', url: '/nope', headers: { 'content-type': 'text/xml' }, payload: '<a/>' });
    expect(reply.statusCode).toBe(404);
    expect(reply.json()).toEqual(NOT_FOUND_BODY);
  });

  it('AC-3: a known route with a broken body keeps its 400, and with no token its 401', async () => {
    const authorization = `Bearer ${OPERATOR_TOKEN}`;
    const bad = await app.inject({ method: 'POST', url: '/v1/partners', headers: { ...JSON_TYPE, authorization }, payload: '{bad' });
    expect(bad.statusCode).toBe(400);
    const anonymous = await app.inject({ method: 'POST', url: '/v1/partners', headers: JSON_TYPE, payload: '{bad' });
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('req-1503-same-errors-everywhere: a broken socket gets no reply', () => {
  it.each([
    ['a socket that cannot take a write', false, 'HPE_INVALID_METHOD', false],
    ['a reset socket', true, 'ECONNRESET', false],
    ['a socket whose write throws', true, 'HPE_INVALID_METHOD', true],
  ])('AC-3: %s is destroyed with no throw', async (_label, writable, code, throws) => {
    await app.ready();
    const calls = { written: 0, destroyed: 0 };
    const socket = {
      writable,
      destroyed: false,
      write: () => {
        if (throws) throw new Error('write failed');
        calls.written += 1;
        return true;
      },
      destroy: () => {
        calls.destroyed += 1;
      },
    };
    expect(() => app.server.emit('clientError', Object.assign(new Error('fault'), { code }), socket)).not.toThrow();
    expect(calls).toEqual({ written: 0, destroyed: 1 });
  });
});
