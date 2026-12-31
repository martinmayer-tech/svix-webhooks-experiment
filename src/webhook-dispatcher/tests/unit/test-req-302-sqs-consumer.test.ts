import { describe, expect, it, vi } from 'vitest';
import {
  createConsumer,
  type Consumer,
  type QueueApi,
  type QueueMessage,
} from '../../src/consumer.js';
import type { Sender, SendResult } from '../../src/sender.js';
import type { EventDetail, Logger } from '../../src/types.js';

const EVENT_IDS = [
  '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77',
  '0a8e3b6c-2d4f-4a1b-9e7c-5f3d2b1a0c99',
  'e4b7c2d9-1f6a-4c3e-b8d5-7a9f0e2c4b61',
] as const;
const CATEGORY_ID = '3f1c9a52-7b1e-4d2a-9c3b-5e6f7a8b9c0d';
const CUSTOMER_ID = '6d2e8f4a-1c9b-4e3d-a7f5-2b8c0d9e1f36';
const TIMESTAMP = '2026-12-12T03:00:00.000Z';

interface LogEntry {
  level: 'info' | 'error';
  obj: object;
  msg: string;
}

function fakeLogger() {
  const entries: LogEntry[] = [];
  const logger: Logger = {
    info(obj, msg) {
      entries.push({ level: 'info', obj, msg });
    },
    error(obj, msg) {
      entries.push({ level: 'error', obj, msg });
    },
  };
  return { logger, entries };
}

// A fake sender. `outcomeFor` decides each event's outcome. Every batch it receives is recorded.
function fakeSender(outcomeFor: (event: EventDetail) => SendResult['outcome'] = () => 'sent') {
  const batches: EventDetail[][] = [];
  const sender: Sender = {
    async sendBatch(events) {
      batches.push(events);
      return events.map((event) => ({ id: event.id, type: event.type, outcome: outcomeFor(event) }));
    },
  };
  return { sender, batches };
}

// A fake SQS API. Each call to receive returns the next batch in `batches`, or an empty list once they run out.
function fakeQueue(batches: QueueMessage[][]) {
  const received: Array<[number, number]> = [];
  const deleted: string[] = [];
  const queue: QueueApi = {
    async receive(maxMessages, waitSeconds) {
      received.push([maxMessages, waitSeconds]);
      return batches.shift() ?? [];
    },
    async delete(receiptHandle) {
      deleted.push(receiptHandle);
    },
  };
  return { queue, received, deleted };
}

function categoryCreated(id: string) {
  return {
    id,
    type: 'category.created',
    occurredAt: TIMESTAMP,
    data: {
      id: CATEGORY_ID,
      name: 'Tea',
      slug: 'tea',
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    },
  };
}

// An EventBridge event as SQS delivers it. `detail-type` defaults to the detail's type.
function eventBridgeBody(detail: unknown, detailType?: string, source = 'core-api'): string {
  const type = (detail as { type: string }).type;
  return JSON.stringify({
    version: '0',
    id: '5b1e2d3c-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
    source,
    'detail-type': detailType ?? type,
    time: TIMESTAMP,
    region: 'eu-west-2',
    account: '000000000000',
    resources: [],
    detail,
  });
}

function message(messageId: string, receiptHandle: string, body: string): QueueMessage {
  return { messageId, receiptHandle, body };
}

describe('req-302-sqs-consumer: the consumer dispatches valid events and deletes what succeeds', () => {
  it('req-302-sqs-consumer: AC-1 valid batch sends 3 events in queue order in one call, then deletes all 3 messages', async () => {
    const messages = EVENT_IDS.map((id, i) =>
      message(`msg-${i + 1}`, `rh-${i + 1}`, eventBridgeBody(categoryCreated(id))),
    );
    const { queue, deleted } = fakeQueue([messages]);
    const { sender, batches } = fakeSender();
    const { logger } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(batches).toHaveLength(1);
    expect(batches[0]?.map((event) => event.id)).toEqual([...EVENT_IDS]);
    expect(deleted).toEqual(['rh-1', 'rh-2', 'rh-3']);
  });

  it('req-302-sqs-consumer: AC-2 a failed send keeps its message and logs one failure with event id and type', async () => {
    const messages = [
      message('msg-1', 'rh-1', eventBridgeBody(categoryCreated(EVENT_IDS[0]))),
      message('msg-2', 'rh-2', eventBridgeBody(categoryCreated(EVENT_IDS[1]))),
    ];
    const { queue, deleted } = fakeQueue([messages]);
    const { sender } = fakeSender((event) => (event.id === EVENT_IDS[1] ? 'failed' : 'sent'));
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(deleted).toEqual(['rh-1']);
    const errors = entries.filter((entry) => entry.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.obj).toMatchObject({ id: EVENT_IDS[1], type: 'category.created' });
  });

  it('req-302-sqs-consumer: AC-3 a non-JSON body and a customer.created event with a missing field both stay on the queue (REQ-2901), neither is sent, and no log line holds the email or name', async () => {
    const invalidCustomer = {
      id: EVENT_IDS[2],
      type: 'customer.created',
      occurredAt: TIMESTAMP,
      data: {
        id: CUSTOMER_ID,
        name: 'Ada Lovelace',
        email: 'ada@example.test',
        createdAt: TIMESTAMP,
        // updatedAt is required by the schema and missing on purpose.
      },
    };
    const messages = [
      message('msg-bad', 'rh-bad', 'this is not json {'),
      message('msg-cust', 'rh-cust', eventBridgeBody(invalidCustomer)),
    ];
    const { queue, deleted } = fakeQueue([messages]);
    const { sender, batches } = fakeSender();
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(deleted).toEqual([]);
    expect(batches.flat()).toEqual([]);
    const errors = entries.filter((entry) => entry.level === 'error');
    expect(errors).toHaveLength(2);
    expect(errors[0]?.obj).toMatchObject({ messageId: 'msg-bad' });
    expect(errors[1]?.obj).toMatchObject({ messageId: 'msg-cust' });
    const serialised = JSON.stringify(entries);
    expect(serialised).not.toContain('ada@example.test');
    expect(serialised).not.toContain('Ada Lovelace');
  });

  it('req-302-sqs-consumer: a failed delete logs the message id and the batch still deletes the rest', async () => {
    const messages = EVENT_IDS.map((id, i) =>
      message(`msg-${i + 1}`, `rh-${i + 1}`, eventBridgeBody(categoryCreated(id))),
    );
    const deleted: string[] = [];
    const queue: QueueApi = {
      async receive() {
        return messages;
      },
      async delete(receiptHandle) {
        if (receiptHandle === 'rh-1') throw new Error('throttled');
        deleted.push(receiptHandle);
      },
    };
    const { sender } = fakeSender();
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    const counts = await consumer.runOnce();

    expect(deleted).toEqual(['rh-2', 'rh-3']);
    expect(counts).toEqual({ received: 3, sent: 3, skipped: 0, failed: 0, invalid: 0 });
    const errors = entries.filter((entry) => entry.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.obj).toMatchObject({ messageId: 'msg-1' });
  });

  it('req-302-sqs-consumer: ReceiveMessage asks for 10 messages with the configured wait', async () => {
    const { queue, received } = fakeQueue([]);
    const { sender } = fakeSender();
    const { logger } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(received).toEqual([[10, 20]]);
  });

  it('req-302-sqs-consumer: an empty receive returns zero counts, logs nothing, and sends nothing', async () => {
    const { queue } = fakeQueue([]);
    const { sender, batches } = fakeSender();
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 0 });

    const counts = await consumer.runOnce();

    expect(counts).toEqual({ received: 0, sent: 0, skipped: 0, failed: 0, invalid: 0 });
    expect(batches).toEqual([]);
    expect(entries).toEqual([]);
  });

  it('req-302-sqs-consumer: a skipped event is deleted and counted as skipped in the batch log', async () => {
    const { queue, deleted } = fakeQueue([
      [message('msg-1', 'rh-1', eventBridgeBody(categoryCreated(EVENT_IDS[0])))],
    ]);
    const { sender } = fakeSender(() => 'skipped');
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(deleted).toEqual(['rh-1']);
    expect(entries).toContainEqual({
      level: 'info',
      obj: { received: 1, sent: 0, skipped: 1, failed: 0, invalid: 0 },
      msg: 'dispatch batch',
    });
  });

  it('req-302-sqs-consumer: a body with source other than core-api is invalid, unsent, and stays on the queue (REQ-2901)', async () => {
    const body = eventBridgeBody(categoryCreated(EVENT_IDS[0]), 'category.created', 'other-service');
    const { queue, deleted } = fakeQueue([[message('msg-1', 'rh-1', body)]]);
    const { sender, batches } = fakeSender();
    const { logger, entries } = fakeLogger();
    const consumer = createConsumer({ queue, sender, logger, waitSeconds: 20 });

    await consumer.runOnce();

    expect(deleted).toEqual([]);
    expect(batches.flat()).toEqual([]);
    expect(entries.filter((entry) => entry.level === 'error')).toHaveLength(1);
  });

  it('req-302-sqs-consumer: a failed ReceiveMessage logs one error, waits 1 s, then polls again until stop', async () => {
    const { sender } = fakeSender();
    const { logger, entries } = fakeLogger();
    const waits: number[] = [];
    const sleep = async (ms: number): Promise<void> => {
      waits.push(ms);
    };
    let stopped: Promise<void> | undefined;
    let calls = 0;
    const queue: QueueApi = {
      async receive() {
        calls += 1;
        if (calls === 1) throw new Error('ReceiveMessage failed');
        // Request the stop from inside the second poll: the loop ends after this batch.
        stopped = consumer.stop();
        return [];
      },
      async delete() {
        throw new Error('delete should not be called');
      },
    };
    // The queue reads `consumer` only after start(), so the later const is in scope by then.
    const consumer: Consumer = createConsumer({ queue, sender, logger, waitSeconds: 20, sleep });

    consumer.start();
    await vi.waitFor(() => {
      expect(stopped).toBeDefined();
    });
    await stopped;

    expect(calls).toBe(2);
    expect(waits).toEqual([1000]);
    expect(entries.filter((entry) => entry.level === 'error')).toHaveLength(1);
  });
});
