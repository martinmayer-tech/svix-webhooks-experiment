import { setTimeout as delay } from 'node:timers/promises';
import { isOwnedEventType, validateEvent } from '@svix-webhooks-experiment/api-events';
import { startProcessSpan, type EventSpan } from '@svix-webhooks-experiment/tracing';
import type { Sender, SendOutcome, SendResult } from './sender.js';
import type { EventDetail, Logger } from './types.js';

export interface QueueMessage {
  messageId: string;
  receiptHandle: string;
  body: string;
  /** The SQS `AWSTraceHeader` attribute, when the message carries one. */
  traceHeader?: string;
}

export interface QueueApi {
  /** `stop` ends an open receive. The call then rejects with the signal's reason. */
  receive(maxMessages: number, waitSeconds: number, stop?: AbortSignal): Promise<QueueMessage[]>;
  delete(receiptHandle: string): Promise<void>;
}

export interface BatchCounts {
  received: number;
  sent: number;
  skipped: number;
  /** Events that stay on the queue. SQS moves each one to the dead-letter queue after its last try. */
  failed: number;
  /** The failed events whose body is no valid event. */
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
  /** Aborts an open receive, then waits for the batch in hand to finish its sends and deletes. */
  stop(): Promise<void>;
}

const BATCH_SIZE = 10;
const POLL_ERROR_WAIT_MS = 1000;
const MAX_ERROR_TEXT = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Reads a log message from any thrown value (REQ-1403). An Error gives its message. Any other
 * value gives its String form. The text is cut to 200 characters. A value whose conversion
 * throws gives `unknown error`.
 */
export function describeThrown(value: unknown): string {
  try {
    const text = value instanceof Error ? String(value.message) : String(value);
    return text.slice(0, MAX_ERROR_TEXT);
  } catch {
    return 'unknown error';
  }
}

function emptyCounts(): BatchCounts {
  return { received: 0, sent: 0, skipped: 0, failed: 0, invalid: 0 };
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

interface ValidEntry {
  message: QueueMessage;
  event: EventDetail;
}

export function createConsumer(options: ConsumerOptions): Consumer {
  const { queue, sender, logger, waitSeconds } = options;
  const sleep = options.sleep ?? delay;
  const stopSignal = new AbortController();
  let loop: Promise<void> | undefined;

  // The log lines carry ids, types, and counts only. A payload, detail, or data field never reaches the logger.

  // One failed delete must not stop the rest of the batch. SQS returns that message, and Svix refuses the repeat with 409.
  async function deleteMessage(message: QueueMessage): Promise<void> {
    try {
      await queue.delete(message.receiptHandle);
    } catch (error) {
      logger.error({ messageId: message.messageId, error: describeThrown(error) }, 'delete failed, SQS will return the message');
    }
  }

  /**
   * Sends the valid events, counts each outcome, and deletes each message that needs no more work.
   * Each event's Svix calls run in its process span, so each call is a child client span.
   */
  async function dispatch(valid: ValidEntry[], counts: BatchCounts): Promise<void> {
    const spans = new Map<EventDetail, EventSpan>(
      valid.map(({ message, event }) => [event, startProcessSpan(event, message.traceHeader)]),
    );
    let results: SendResult[];
    try {
      // The sender returns one result per event, in input order.
      results = await sender.sendBatch(
        valid.map((entry) => entry.event),
        (event, work) => spans.get(event)?.run(work) ?? work(),
      );
    } catch (error) {
      for (const span of spans.values()) span.end(true);
      throw error;
    }
    for (const [index, { message, event }] of valid.entries()) {
      const sent: SendOutcome = results[index]?.outcome ?? 'failed';
      // The operator can add the partner or correct its key, so the event waits (ADR-0068).
      const unknownPartner = sent === 'skipped' && isOwnedEventType(event.type);
      const outcome = unknownPartner ? 'failed' : sent;
      const resent = results[index]?.resent;
      if (resent) logger.info({ id: event.id, type: event.type, resent }, 'Svix had stopped before it sent the event, so it goes out again');
      counts[outcome] += 1;
      spans.get(event)?.end(outcome === 'failed');
      if (outcome === 'failed') {
        const reason = unknownPartner ? 'no application for the partner' : 'dispatch failed';
        logger.error({ id: event.id, type: event.type }, `${reason}, message kept for retry`);
      } else {
        await deleteMessage(message);
      }
    }
  }

  async function runOnce(): Promise<BatchCounts> {
    const messages = await queue.receive(BATCH_SIZE, waitSeconds, stopSignal.signal);
    if (messages.length === 0) {
      return emptyCounts();
    }
    const counts: BatchCounts = { ...emptyCounts(), received: messages.length };
    const valid: ValidEntry[] = [];
    for (const message of messages) {
      const event = parseEvent(message.body);
      if (event === undefined) {
        counts.invalid += 1;
        counts.failed += 1;
        logger.error({ messageId: message.messageId }, 'event refused: body failed validation, message kept for retry');
      } else {
        valid.push({ message, event });
      }
    }
    if (valid.length > 0) {
      await dispatch(valid, counts);
    }
    logger.info({ ...counts }, 'dispatch batch');
    return counts;
  }

  /** Waits after a failed poll. A stop ends the wait. */
  async function pauseAfterError(): Promise<void> {
    const { signal } = stopSignal;
    if (signal.aborted) return;
    let wake: () => void = () => undefined;
    const stopped = new Promise<void>((resolve) => {
      wake = resolve;
    });
    signal.addEventListener('abort', wake, { once: true });
    try {
      await Promise.race([sleep(POLL_ERROR_WAIT_MS), stopped]);
    } finally {
      signal.removeEventListener('abort', wake);
    }
  }

  async function pollLoop(): Promise<void> {
    const { signal } = stopSignal;
    while (!signal.aborted) {
      try {
        await runOnce();
      } catch (error) {
        // Only the stop's own abort is silent. Any other fault still gets its line, even during a stop.
        if (signal.aborted && error === signal.reason) return;
        logger.error({ error: describeThrown(error) }, 'poll failed, retrying');
        await pauseAfterError();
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
      stopSignal.abort();
      await loop;
    },
  };
}
