// REQ-1502: each SQS call has a limit, a stop aborts an open receive and keeps the batch in hand,
// and the service stops within 2 s and still answers the open request (ADR-0041).
//
// ../../src/sqs-api.js
//   createQueueApi(settings: QueueApiSettings): QueueApi
// ../../src/consumer.js
//   createConsumer(options: ConsumerOptions): Consumer
//   QueueApi.receive(maxMessages: number, waitSeconds: number, signal?: AbortSignal): Promise<QueueMessage[]>
// ../../src/app.js
//   buildApp(options?: AppOptions): FastifyInstance

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer as createHttpServer, type Server as HttpServer, type ServerResponse } from 'node:http';
import { connect, createServer as createTcpServer, type AddressInfo, type Server as TcpServer, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createConsumer, type QueueApi, type QueueMessage } from '../../src/consumer.js';
import type { Sender } from '../../src/sender.js';
import { createQueueApi } from '../../src/sqs-api.js';
import type { Logger } from '../../src/types.js';

const DISPATCHER_ROOT = fileURLToPath(new URL('../..', import.meta.url));
// Not credentials. The SDK needs a key pair to sign, and each stand-in ignores the signature.
const DUMMY_CREDENTIALS = { accessKeyId: 'test', secretAccessKey: 'test' };
const RECEIVE_LIMIT_MESSAGE = 'The SQS receive call ran past its time limit.';
const DELETE_LIMIT_MESSAGE = 'The SQS delete call ran past its time limit.';
const EVENT_IDS = [
  '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77',
  '0a8e3b6c-2d4f-4a1b-9e7c-5f3d2b1a0c99',
] as const;

let closers: Array<() => Promise<unknown>> = [];

afterEach(async () => {
  vi.useRealTimers();
  const pending = closers;
  closers = [];
  for (const close of pending) await close();
});

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Waits for real I/O under a fake clock. `vi.waitUntil` would move that clock. */
async function until(check: () => boolean): Promise<void> {
  while (!check()) await new Promise((resolve) => setImmediate(resolve));
}

async function listen(server: TcpServer | HttpServer): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A TCP listener that accepts each socket and never answers. */
async function hungListener(): Promise<{ url: string; connections: () => number }> {
  const sockets: Socket[] = [];
  const server = createTcpServer((socket) => {
    sockets.push(socket);
    socket.resume();
    socket.on('error', () => undefined);
  });
  const url = await listen(server);
  closers.push(() => {
    for (const socket of sockets) socket.destroy();
    return new Promise((resolve) => server.close(resolve));
  });
  return { url, connections: () => sockets.length };
}

/** An SQS stand-in. `answer` gets the operation name, the parsed body, and the open response. */
async function sqsStandIn(
  answer: (operation: string, body: Record<string, unknown>, response: ServerResponse) => void,
): Promise<string> {
  const server = createHttpServer((request, response) => {
    let text = '';
    request.on('data', (chunk: Buffer) => (text += chunk.toString()));
    request.on('end', () => {
      const operation = String(request.headers['x-amz-target']).replace('AmazonSQS.', '');
      answer(operation, JSON.parse(text) as Record<string, unknown>, response);
    });
  });
  const url = await listen(server);
  closers.push(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return url;
}

function json(response: ServerResponse, body: unknown): void {
  response.writeHead(200, { 'content-type': 'application/x-amz-json-1.0' }).end(JSON.stringify(body));
}

const queueAt = (url: string): QueueApi =>
  createQueueApi({ queueUrl: `${url}/000000000000/q`, region: 'eu-west-2', endpoint: url, credentials: DUMMY_CREDENTIALS });

interface LogEntry {
  level: 'info' | 'error';
  obj: Record<string, unknown>;
  msg: string;
}

function fakeLogger(): { logger: Logger; errors: () => LogEntry[]; entries: LogEntry[] } {
  const entries: LogEntry[] = [];
  const add = (level: LogEntry['level']) => (obj: object, msg: string) => {
    entries.push({ level, obj: obj as Record<string, unknown>, msg });
  };
  return {
    logger: { info: add('info'), error: add('error') },
    errors: () => entries.filter((entry) => entry.level === 'error'),
    entries,
  };
}

const sentSender: Sender = {
  async sendBatch(events) {
    return events.map((event) => ({ id: event.id, type: event.type, outcome: 'sent' }));
  },
};

function eventBody(id: string): string {
  const detail = {
    id,
    type: 'category.deleted',
    occurredAt: '2026-12-12T03:00:00.000Z',
    data: { id: '3f1c9a52-7b1e-4d2a-9c3b-5e6f7a8b9c0d' },
  };
  return JSON.stringify({ source: 'core-api', 'detail-type': detail.type, detail });
}

const SQS_MESSAGES = EVENT_IDS.map((id, index) => ({
  MessageId: `m${index + 1}`,
  ReceiptHandle: `h${index + 1}`,
  Body: eventBody(id),
  // The SDK refuses a message whose checksum does not match.
  MD5OfBody: createHash('md5').update(eventBody(id)).digest('hex'),
}));
const QUEUE_MESSAGES: QueueMessage[] = SQS_MESSAGES.map((message) => ({
  messageId: message.MessageId,
  receiptHandle: message.ReceiptHandle,
  body: message.Body,
}));

/** Starts the call under a fake clock and reports how it stands, without waiting for it. */
function track<T>(call: Promise<T>): { state: () => string; settled: Promise<unknown> } {
  let state = 'open';
  const settled = call.then(
    (value) => {
      state = 'resolved';
      return value;
    },
    (error: unknown) => {
      state = 'rejected';
      return error;
    },
  );
  return { state: () => state, settled };
}

describe('req-1502-bounded-queue-and-stop: AC-1 each SQS call has a limit', () => {
  it('req-1502-bounded-queue-and-stop: AC-1 a hung SQS logs one line within 6 s and polling goes on', async () => {
    const listener = await hungListener();
    const { logger, errors } = fakeLogger();
    const consumer = createConsumer({ queue: queueAt(listener.url), sender: sentSender, logger, waitSeconds: 0 });
    closers.unshift(() => consumer.stop());

    consumer.start();
    await vi.waitFor(() => expect(errors()).toHaveLength(1), { timeout: 6000, interval: 20 });
    expect(errors()[0]).toEqual({ level: 'error', obj: { error: RECEIVE_LIMIT_MESSAGE }, msg: 'poll failed, retrying' });
    const before = listener.connections();
    await vi.waitFor(() => expect(listener.connections()).toBeGreaterThan(before), { timeout: 3000, interval: 20 });
    expect(errors()).toHaveLength(1);
  }, 15_000);

  it('req-1502-bounded-queue-and-stop: AC-1 a quiet 20 s poll stays open past 20 s and is no fault', async () => {
    let open: ServerResponse | undefined;
    const waits: unknown[] = [];
    const url = await sqsStandIn((_operation, body, response) => {
      waits.push(body['WaitTimeSeconds']);
      open = response;
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const poll = track(queueAt(url).receive(10, 20));
    await until(() => open !== undefined);

    // SQS answers a quiet poll at 20 s, and a slow network can add to that. The limit is 25 s.
    await vi.advanceTimersByTimeAsync(24_900);
    expect(poll.state()).toBe('open');
    json(open as ServerResponse, {});

    expect(await poll.settled).toEqual([]);
    expect(poll.state()).toBe('resolved');
    expect(waits).toEqual([20]);
  });

  it('req-1502-bounded-queue-and-stop: AC-1 a 20 s poll with no answer fails at 25 s', async () => {
    const listener = await hungListener();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const poll = track(queueAt(listener.url).receive(10, 20));
    await until(() => listener.connections() > 0);

    await vi.advanceTimersByTimeAsync(24_900);
    expect(poll.state()).toBe('open');
    await vi.advanceTimersByTimeAsync(200);
    expect(await poll.settled).toEqual(new Error(RECEIVE_LIMIT_MESSAGE));
  });

  it('req-1502-bounded-queue-and-stop: AC-1 quiet polls of 1 s log no error', async () => {
    let polls = 0;
    const url = await sqsStandIn((_operation, _body, response) => {
      polls += 1;
      setTimeout(() => json(response, {}), 1000);
    });
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue: queueAt(url), sender: sentSender, logger, waitSeconds: 1 });

    consumer.start();
    await vi.waitFor(() => expect(polls).toBeGreaterThanOrEqual(3), { timeout: 5000 });
    await consumer.stop();

    expect(entries).toEqual([]);
  }, 10_000);

  it('req-1502-bounded-queue-and-stop: AC-1 a delete, a stalled body, and a stalled credential lookup each end at the limit', async () => {
    const listener = await hungListener();
    let stalled = false;
    const stallUrl = await sqsStandIn((_operation, _body, response) => {
      response.writeHead(200, { 'content-type': 'application/x-amz-json-1.0', 'content-length': '500' });
      response.write('{"Mess');
      stalled = true;
    });
    const noCredentials = createQueueApi({
      queueUrl: `${listener.url}/000000000000/q`,
      region: 'eu-west-2',
      endpoint: listener.url,
      credentials: (() => new Promise(() => undefined)) as never,
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const removal = track(queueAt(listener.url).delete('h1'));
    const body = track(queueAt(stallUrl).receive(10, 0));
    const lookup = track(noCredentials.receive(10, 0));
    await until(() => stalled && listener.connections() > 0);

    await vi.advanceTimersByTimeAsync(4900);
    expect([removal.state(), body.state(), lookup.state()]).toEqual(['open', 'open', 'open']);
    await vi.advanceTimersByTimeAsync(200);
    expect(await removal.settled).toEqual(new Error(DELETE_LIMIT_MESSAGE));
    expect(await body.settled).toEqual(new Error(RECEIVE_LIMIT_MESSAGE));
    expect(await lookup.settled).toEqual(new Error(RECEIVE_LIMIT_MESSAGE));
  });
});

describe('req-1502-bounded-queue-and-stop: AC-2 a stop ends an open receive and keeps the batch', () => {
  async function timedStop(stop: () => Promise<void>): Promise<number> {
    const start = performance.now();
    await stop();
    return performance.now() - start;
  }

  it('req-1502-bounded-queue-and-stop: AC-2 stop() aborts an open receive within 1 s with no error line', async () => {
    const listener = await hungListener();
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue: queueAt(listener.url), sender: sentSender, logger, waitSeconds: 20 });

    consumer.start();
    await vi.waitFor(() => expect(listener.connections()).toBe(1));

    expect(await timedStop(() => consumer.stop())).toBeLessThan(1000);
    expect(entries).toEqual([]);
    await wait(100);
    expect(listener.connections()).toBe(1);
  });

  it('req-1502-bounded-queue-and-stop: AC-2 stop() ends the 1 s wait after a failed poll', async () => {
    const { logger, errors } = fakeLogger();
    let polls = 0;
    const queue: QueueApi = {
      async receive() {
        polls += 1;
        throw new Error('ReceiveMessage failed');
      },
      async delete() {},
    };
    const consumer = createConsumer({ queue, sender: sentSender, logger, waitSeconds: 0, sleep: () => new Promise(() => undefined) });

    consumer.start();
    await vi.waitFor(() => expect(errors()).toHaveLength(1));

    expect(await timedStop(() => consumer.stop())).toBeLessThan(500);
    expect(polls).toBe(1);
    expect(errors()).toHaveLength(1);
  });

  it('req-1502-bounded-queue-and-stop: AC-2 a receive that fails on its own during a stop still logs', async () => {
    const { logger, errors } = fakeLogger();
    let fail: (error: Error) => void = () => undefined;
    const queue: QueueApi = {
      receive: () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
      async delete() {},
    };
    const consumer = createConsumer({ queue, sender: sentSender, logger, waitSeconds: 0 });

    consumer.start();
    const stopped = consumer.stop();
    fail(new Error('AccessDenied'));
    await stopped;

    expect(errors().map((entry) => entry.obj)).toEqual([{ error: 'AccessDenied' }]);
  });

  it('req-1502-bounded-queue-and-stop: AC-2 a stop during a send still sends and deletes the batch in hand', async () => {
    const deleted: unknown[] = [];
    let receives = 0;
    const url = await sqsStandIn((operation, body, response) => {
      if (operation === 'DeleteMessage') {
        deleted.push(body['ReceiptHandle']);
        // Each delete is slow, so the stop is well under way while the deletes run.
        setTimeout(() => json(response, {}), 100);
        return;
      }
      receives += 1;
      json(response, receives === 1 ? { Messages: SQS_MESSAGES } : {});
    });
    const { logger, errors, entries } = fakeLogger();
    const sent: string[] = [];
    let release: () => void = () => undefined;
    let sending = false;
    const sender: Sender = {
      async sendBatch(events) {
        sending = true;
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        sent.push(...events.map((event) => event.id));
        return events.map((event) => ({ id: event.id, type: event.type, outcome: 'sent' }));
      },
    };
    const consumer = createConsumer({ queue: queueAt(url), sender, logger, waitSeconds: 20 });

    consumer.start();
    await vi.waitFor(() => expect(sending).toBe(true));
    let stopped = false;
    const stop = consumer.stop().then(() => {
      stopped = true;
    });
    await wait(100);
    expect(stopped).toBe(false);
    release();
    await stop;

    expect(sent).toEqual([...EVENT_IDS]);
    expect(deleted).toEqual(['h1', 'h2']);
    expect(receives).toBe(1);
    expect(errors()).toEqual([]);
    expect(entries.at(-1)).toMatchObject({ msg: 'dispatch batch', obj: { received: 2, sent: 2 } });
  });

  it('req-1502-bounded-queue-and-stop: AC-2 messages that arrive as the stop starts are still sent and deleted', async () => {
    const deleted: string[] = [];
    const { logger, errors, entries } = fakeLogger();
    let stop: Promise<void> | undefined;
    const queue: QueueApi = {
      async receive() {
        await wait(10);
        stop = consumer.stop();
        return QUEUE_MESSAGES;
      },
      async delete(receiptHandle) {
        deleted.push(receiptHandle);
      },
    };
    const consumer = createConsumer({ queue, sender: sentSender, logger, waitSeconds: 20 });

    consumer.start();
    await vi.waitFor(() => expect(stop).toBeDefined());
    await stop;

    expect(deleted).toEqual(['h1', 'h2']);
    expect(errors()).toEqual([]);
    expect(entries.at(-1)).toMatchObject({ msg: 'dispatch batch', obj: { sent: 2 } });
  });

  it('req-1502-bounded-queue-and-stop: AC-2 a receive after the stop never reaches SQS', async () => {
    const listener = await hungListener();
    const stop = new AbortController();
    stop.abort(new Error('stopped'));

    await expect(queueAt(listener.url).receive(10, 20, stop.signal)).rejects.toThrow('stopped');
    await wait(100);
    expect(listener.connections()).toBe(0);
  });
});

describe('req-1502-bounded-queue-and-stop: AC-3 the service stops within 2 s and answers the open request', () => {
  /** Opens a socket, writes `text`, and gathers what comes back. */
  async function openSocket(port: number, text: string): Promise<{ received: () => string; closed: Promise<void> }> {
    let received = '';
    const socket = connect(port, '127.0.0.1');
    socket.on('data', (chunk: Buffer) => (received += chunk.toString('latin1')));
    socket.on('error', () => undefined);
    const closed = new Promise<void>((resolve) => socket.on('close', () => resolve()));
    await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
    if (text !== '') socket.write(text);
    return { received: () => received, closed };
  }

  const get = (path: string) => `GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: keep-alive\r\n\r\n`;

  async function listenApp(app: FastifyInstance): Promise<number> {
    await app.listen({ port: 0, host: '127.0.0.1' });
    return (app.server.address() as AddressInfo).port;
  }

  it('req-1502-bounded-queue-and-stop: AC-3 an idle socket and a silent socket do not hold the stop', async () => {
    const app = buildApp({ logger: false });
    const port = await listenApp(app);
    const idle = await openSocket(port, get('/health'));
    const silent = await openSocket(port, '');
    await vi.waitFor(() => expect(idle.received()).toContain('{"status":"ok"}'));

    const start = performance.now();
    await app.close();

    expect(performance.now() - start).toBeLessThan(2000);
    await Promise.all([idle.closed, silent.closed]);
  }, 15_000);

  it('req-1502-bounded-queue-and-stop: AC-3 a request held open across the stop gets its reply with Connection: close', async () => {
    const app = buildApp({ logger: false });
    let release: () => void = () => undefined;
    let held = false;
    app.get('/held', async () => {
      held = true;
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return { held: true };
    });
    const port = await listenApp(app);
    const request = await openSocket(port, get('/held'));
    await vi.waitFor(() => expect(held).toBe(true));

    const closing = app.close();
    // Longer than the 250 ms quiet time, so the open request alone holds the socket.
    await wait(600);
    expect(request.received()).toBe('');
    release();
    await closing;
    await request.closed;

    expect(request.received()).toMatch(/^HTTP\/1\.1 200 OK\r\n/);
    expect(request.received()).toMatch(/\r\nconnection: close\r\n/i);
    expect(request.received().endsWith('{"held":true}')).toBe(true);
  }, 15_000);

  it('req-1502-bounded-queue-and-stop: AC-3 the real process ends on SIGTERM during a hung receive', async () => {
    const sqs = await hungListener();
    const svix = createHttpServer((request, response) => {
      request.resume();
      request.on('end', () => {
        const now = '2026-12-12T03:00:00.000Z';
        response.writeHead(201, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ name: 'x', description: 'x', createdAt: now, updatedAt: now, deprecated: false }));
      });
    });
    const svixUrl = await listen(svix);
    closers.push(() => {
      svix.closeAllConnections();
      return new Promise((resolve) => svix.close(resolve));
    });
    const spare = createTcpServer();
    const port = new URL(await listen(spare)).port;
    await new Promise((resolve) => spare.close(resolve));

    const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: DISPATCHER_ROOT,
      env: {
        PATH: process.env['PATH'] ?? '',
        AWS_ACCESS_KEY_ID: 'test',
        AWS_SECRET_ACCESS_KEY: 'test',
        AWS_REGION: 'eu-west-2',
        SQS_ENDPOINT: sqs.url,
        SQS_QUEUE_URL: `${sqs.url}/000000000000/q`,
        SVIX_SERVER_URL: svixUrl,
        SVIX_AUTH_TOKEN: 'testsk_not_a_secret',
        PORT: port,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    const exited = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
    closers.unshift(async () => child.kill('SIGKILL'));
    await vi.waitFor(() => expect(sqs.connections(), output).toBeGreaterThan(0), { timeout: 20_000 });

    const start = performance.now();
    child.kill('SIGTERM');
    const code = await Promise.race([exited, wait(5000).then(() => 'still running')]);

    expect(code, output).toBe(0);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(output).not.toContain('poll failed');
  }, 40_000);
});
