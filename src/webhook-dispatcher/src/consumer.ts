import { validateEvent } from '@svix-webhooks-experiment/api-events';
import type { Sender, SendOutcome } from './sender.js';
import type { EventDetail, Logger } from './types.js';

export interface QueueMessage {
  messageId: string;
  receiptHandle: string;
  body: string;
}

export interface QueueApi {
  receive(maxMessages: number, waitSeconds: number): Promise<QueueMessage[]>;
  delete(receiptHandle: string): Promise<void>;
}

export interface BatchCounts {
  received: number;
  sent: number;
  skipped: number;
  failed: number;
  invalid: number;
}

export interface ConsumerOptions {
  queue: QueueApi;
  sender: Sender;
  logger: Logger;
  waitSeconds: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface Consumer {
  runOnce(): Promise<BatchCounts>;
  start(): void;
  stop(): Promise<void>;
}

const BATCH_SIZE = 10;
const POLL_ERROR_WAIT_MS = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function emptyCounts(): BatchCounts {
  return { received: 0, sent: 0, skipped: 0, failed: 0, invalid: 0 };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Returns the event detail when the body is a valid core-api EventBridge event, or undefined.
 * The check covers the JSON, the source, the detail-type, and the api-events schema.
 */
function parseEvent(body: string): EventDetail | undefined {
  let envelope: unknown;
  try {
    envelope = JSON.parse(body);
  } catch {
    return undefined;
  }
  if (!isRecord(envelope) || envelope['source'] !== 'core-api') return undefined;
  const detail = envelope['detail'];
  if (!isRecord(detail) || envelope['detail-type'] !== detail['type']) return undefined;
  if (!validateEvent(detail).valid) return undefined;
  return detail as unknown as EventDetail;
}

interface Entry {
  message: QueueMessage;
  event: EventDetail | undefined;
}

export function createConsumer(options: ConsumerOptions): Consumer {
  const { queue, sender, logger, waitSeconds } = options;
  const sleep = options.sleep ?? defaultSleep;
  let stopping = false;
  let loop: Promise<void> | undefined;

  // The log lines carry ids, types, and counts only. A payload, detail, or data field never reaches the logger.
  function logInvalid(entries: Entry[]): void {
    for (const entry of entries) {
      if (entry.event === undefined) {
        logger.error({ messageId: entry.message.messageId }, 'event rejected: body failed validation');
      }
    }
  }

  async function dispatch(entries: Entry[]): Promise<BatchCounts> {
    const events = entries.flatMap((entry) => (entry.event ? [entry.event] : []));
    const results = events.length > 0 ? await sender.sendBatch(events) : [];
    const counts: BatchCounts = { ...emptyCounts(), received: entries.length };
    let next = 0;
    for (const entry of entries) {
      if (entry.event === undefined) {
        counts.invalid += 1;
        await queue.delete(entry.message.receiptHandle);
        continue;
      }
      const outcome: SendOutcome = results[next]?.outcome ?? 'failed';
      next += 1;
      if (outcome === 'failed') {
        counts.failed += 1;
        logger.error({ id: entry.event.id, type: entry.event.type }, 'dispatch failed, message kept for retry');
        continue;
      }
      counts[outcome] += 1;
      await queue.delete(entry.message.receiptHandle);
    }
    return counts;
  }

  async function runOnce(): Promise<BatchCounts> {
    const messages = await queue.receive(BATCH_SIZE, waitSeconds);
    if (messages.length === 0) {
      return emptyCounts();
    }
    const entries = messages.map((message) => ({ message, event: parseEvent(message.body) }));
    logInvalid(entries);
    const counts = await dispatch(entries);
    logger.info(
      { received: counts.received, sent: counts.sent, skipped: counts.skipped, failed: counts.failed, invalid: counts.invalid },
      'dispatch batch',
    );
    return counts;
  }

  async function pollLoop(): Promise<void> {
    while (!stopping) {
      try {
        await runOnce();
      } catch (error) {
        logger.error({ error: (error as Error).message }, 'poll failed, retrying');
        await sleep(POLL_ERROR_WAIT_MS);
      }
    }
  }

  return {
    runOnce,
    start() {
      if (loop !== undefined) return;
      loop = pollLoop();
    },
    async stop() {
      stopping = true;
      await loop;
    },
  };
}
