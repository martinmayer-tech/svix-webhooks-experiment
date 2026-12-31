// REQ-1403: the dispatcher answers 404 for an unknown route before the body parser, and its
// poll loop logs any thrown value and keeps polling. A non-Error delete fault spares the rest of the batch.
//
// ../../src/app.js
//   buildApp(options?: { logger?: boolean | { level: string; stream: Writable } }): FastifyInstance
// ../../src/consumer.js
//   createConsumer(options: ConsumerOptions): Consumer

import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createConsumer, type Consumer, type QueueApi } from '../../src/consumer.js';
import type { Sender } from '../../src/sender.js';
import type { Logger } from '../../src/types.js';

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

type Reply = Awaited<ReturnType<FastifyInstance['inject']>>;

function expectNotFound(reply: Reply): void {
  expect(reply.statusCode).toBe(404);
  expect(reply.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'No such route.' } });
  expect(reply.headers['x-content-type-options']).toBe('nosniff');
}

interface LogEntry {
  level: 'info' | 'error';
  obj: Record<string, unknown>;
  msg: string;
}

function fakeLogger(): { logger: Logger; entries: LogEntry[] } {
  const entries: LogEntry[] = [];
  const logger: Logger = {
    info(obj, msg) {
      entries.push({ level: 'info', obj: obj as Record<string, unknown>, msg });
    },
    error(obj, msg) {
      entries.push({ level: 'error', obj: obj as Record<string, unknown>, msg });
    },
  };
  return { logger, entries };
}

const DELETED_PRODUCT = JSON.stringify({
  source: 'core-api',
  'detail-type': 'product.deleted',
  detail: {
    id: '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77',
    type: 'product.deleted',
    occurredAt: '2026-12-12T03:00:00.000Z',
    data: { id: '7e4a1c2b-9d3f-4b8e-a6c5-3f2e1d0c9b8a' },
  },
});

const idleSender: Sender = {
  async sendBatch() {
    return [];
  },
};

describe('req-1403-dispatcher-robustness: unknown routes', () => {
  it('req-1403-dispatcher-robustness: AC-1 an unknown route gets 404 before the body parser', async () => {
    app = buildApp({ logger: false });
    const badJson = await app.inject({
      method: 'POST',
      url: '/nope',
      payload: '{bad',
      headers: { 'content-type': 'application/json' },
    });
    const large = await app.inject({
      method: 'POST',
      url: '/nope',
      payload: 'x'.repeat(2_000_000),
      headers: { 'content-type': 'application/json' },
    });
    const oddType = await app.inject({
      method: 'POST',
      url: '/nope',
      payload: 'x',
      headers: { 'content-type': 'foo/bar' },
    });

    expectNotFound(badJson);
    expectNotFound(large);
    expectNotFound(oddType);
  });

  it('req-1403-dispatcher-robustness: AC-1 POST /health with a bad body and GET /health keep their replies', async () => {
    app = buildApp({ logger: false });
    const post = await app.inject({
      method: 'POST',
      url: '/health',
      payload: '{bad',
      headers: { 'content-type': 'application/json' },
    });
    const get = await app.inject({ method: 'GET', url: '/health' });

    expectNotFound(post);
    expect(get.statusCode).toBe(200);
    expect(get.json()).toEqual({ status: 'ok' });
  });
});

describe('req-1403-dispatcher-robustness: poll loop', () => {
  it('req-1403-dispatcher-robustness: AC-2 a non-Error rejection keeps the loop alive', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);
    try {
      const { logger, entries } = fakeLogger();
      const waits: number[] = [];
      let calls = 0;
      let stopped: Promise<void> | undefined;
      const queue: QueueApi = {
        async receive() {
          calls += 1;
          if (calls === 1) throw undefined;
          stopped ??= consumer.stop();
          return [];
        },
        async delete() {
          throw new Error('delete should not be called');
        },
      };
      const consumer: Consumer = createConsumer({
        queue,
        sender: idleSender,
        logger,
        waitSeconds: 0,
        sleep: async (ms) => {
          waits.push(ms);
        },
      });

      consumer.start();
      await vi.waitFor(() => {
        expect(stopped).toBeDefined();
      });
      await stopped;
      await new Promise((resolve) => setImmediate(resolve));

      const errors = entries.filter((entry) => entry.level === 'error');
      expect(errors).toHaveLength(1);
      expect(errors[0]?.msg).toBe('poll failed, retrying');
      expect(typeof errors[0]?.obj.error).toBe('string');
      expect(waits).toEqual([1000]);
      expect(calls).toBeGreaterThanOrEqual(2);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('req-1403-dispatcher-robustness: AC-3 odd thrown values give a safe message', async () => {
    const hostile = {
      toString(): string {
        throw new Error('no string for you');
      },
    };
    const thrown: unknown[] = ['y'.repeat(500), 42, null, hostile];
    const { logger, entries } = fakeLogger();
    let calls = 0;
    let stopped: Promise<void> | undefined;
    const queue: QueueApi = {
      async receive() {
        calls += 1;
        if (calls <= thrown.length) throw thrown[calls - 1];
        stopped ??= consumer.stop();
        return [];
      },
      async delete() {
        throw new Error('delete should not be called');
      },
    };
    const consumer: Consumer = createConsumer({
      queue,
      sender: idleSender,
      logger,
      waitSeconds: 0,
      sleep: async () => undefined,
    });

    consumer.start();
    await vi.waitFor(() => {
      expect(stopped).toBeDefined();
    });
    await stopped;

    const messages = entries
      .filter((entry) => entry.level === 'error' && entry.msg === 'poll failed, retrying')
      .map((entry) => entry.obj.error);
    expect(messages).toHaveLength(4);
    for (const message of messages) {
      expect(typeof message).toBe('string');
      expect((message as string).length).toBeLessThanOrEqual(200);
    }
    expect(messages[0]).toBe('y'.repeat(200));
    expect(messages[1]).toBe('42');
    expect(messages[2]).toBe('null');
    expect(messages[3]).toBe('unknown error');
    expect(calls).toBe(thrown.length + 1);
  });
});

describe('req-1403-dispatcher-robustness: delete faults', () => {
  it('req-1403-dispatcher-robustness: a non-Error delete rejection still deletes the rest and logs the batch', async () => {
    const { logger, entries } = fakeLogger();
    const deleted: string[] = [];
    const queue: QueueApi = {
      async receive() {
        return [1, 2, 3].map((n) => ({ messageId: `m${n}`, receiptHandle: `h${n}`, body: DELETED_PRODUCT }));
      },
      async delete(receiptHandle) {
        deleted.push(receiptHandle);
        throw undefined;
      },
    };
    const sender: Sender = { sendBatch: async (events) => events.map(({ id, type }) => ({ id, type, outcome: 'sent' })) };
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 0 });

    const counts = await consumer.runOnce();

    expect(deleted).toEqual(['h1', 'h2', 'h3']);
    const faults = entries.filter((entry) => entry.msg === 'delete failed, SQS will return the message');
    expect(faults.map((entry) => entry.obj)).toEqual([
      { messageId: 'm1', error: 'undefined' },
      { messageId: 'm2', error: 'undefined' },
      { messageId: 'm3', error: 'undefined' },
    ]);
    expect(entries.at(-1)?.msg).toBe('dispatch batch');
    expect(counts.sent).toBe(3);
  });
});
