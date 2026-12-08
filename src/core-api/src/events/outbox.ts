import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { PutEventsClient, PutEventsEntry, PutEventsResult } from './client.js';
import type { EventSink } from './sink.js';

/** The two log levels the drainer uses. Fastify's `app.log` meets it. */
export interface EventLog {
  info(fields: object, message: string): void;
  error(fields: object, message: string): void;
}

export interface OutboxOptions {
  client: PutEventsClient;
  busName: string;
  log: EventLog;
  batchSize?: number;
  maxTries?: number;
  baseDelayMs?: number;
  callTimeoutMs?: number;
  capacity?: number;
  closeTimeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export type Outbox = EventSink & {
  /** Resolves when the outbox is empty and no call is in flight. */
  flush(): Promise<void>;
  size(): number;
};

interface Pending {
  event: ApiEvent;
  tries: number;
}

// An unref'd timer never keeps the process alive on its own.
const unrefSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms).unref();
  });

/**
 * The in-memory outbox and its drainer. A route enqueues and returns at once.
 * The drainer sends batches to EventBridge in write order and retries a failure with backoff.
 */
export function createOutbox(options: OutboxOptions): Outbox {
  const { client, busName, log } = options;
  const batchSize = options.batchSize ?? 10;
  const maxTries = options.maxTries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const callTimeoutMs = options.callTimeoutMs ?? 5000;
  const capacity = options.capacity ?? 10_000;
  const closeTimeoutMs = options.closeTimeoutMs ?? 2000;
  const sleep = options.sleep ?? unrefSleep;

  const queue: Pending[] = [];
  let draining: Promise<void> | undefined;
  let scheduled: NodeJS.Immediate | undefined;
  let inFlight: AbortController | undefined;
  let closing = false;
  let stopped = false;

  const toEntry = ({ event }: Pending): PutEventsEntry => ({
    Source: 'core-api',
    DetailType: event.type,
    Detail: JSON.stringify(event),
    EventBusName: busName,
  });

  /** One `PutEvents` call. A call that runs past `callTimeoutMs` is aborted and counts as thrown. */
  async function call(entries: PutEventsEntry[]): Promise<PutEventsResult> {
    const controller = new AbortController();
    inFlight = controller;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error(`PutEvents timed out after ${callTimeoutMs} ms`));
      }, callTimeoutMs);
      timer.unref();
    });
    try {
      return await Promise.race([client.putEvents(entries, { abortSignal: controller.signal }), timeout]);
    } finally {
      clearTimeout(timer);
      inFlight = undefined;
    }
  }

  /** Sends one batch and returns the events that failed. */
  async function send(batch: Pending[]): Promise<Pending[]> {
    let result: PutEventsResult;
    try {
      result = await call(batch.map(toEntry));
    } catch {
      return batch;
    }
    return batch.filter((_pending, index) => Boolean(result.Entries?.[index]?.ErrorCode));
  }

  async function drain(): Promise<void> {
    while (queue.length > 0 && !stopped) {
      const batch = queue.splice(0, batchSize);
      for (const pending of batch) {
        pending.tries += 1;
      }
      const failed = await send(batch);
      log.info({ sent: batch.length - failed.length, failed: failed.length }, 'event batch sent');

      const retry: Pending[] = [];
      for (const pending of failed) {
        if (pending.tries >= maxTries) {
          log.error(
            { eventId: pending.event.id, eventType: pending.event.type },
            `event dropped after ${maxTries} tries`,
          );
        } else {
          retry.push(pending);
        }
      }
      if (retry.length > 0) {
        queue.unshift(...retry);
        const tries = Math.max(...retry.map((pending) => pending.tries));
        await sleep(baseDelayMs * 2 ** (tries - 1));
      }
    }
  }

  function startDrain(): void {
    if (scheduled) {
      clearImmediate(scheduled);
      scheduled = undefined;
    }
    if (draining || stopped) {
      return;
    }
    draining = drain()
      .catch((error: unknown) => {
        log.error({ err: error instanceof Error ? error.message : String(error) }, 'event drainer failed');
      })
      .finally(() => {
        draining = undefined;
        if (queue.length > 0 && !stopped) {
          schedule();
        }
      });
  }

  // Synchronous enqueues before the next macrotask share one drain, and so share batches.
  function schedule(): void {
    if (!draining && !scheduled && !stopped) {
      scheduled = setImmediate(startDrain);
    }
  }

  async function flush(): Promise<void> {
    for (;;) {
      if (draining) {
        await draining;
        continue;
      }
      if (queue.length === 0 || stopped) {
        return;
      }
      startDrain();
    }
  }

  return {
    enqueue(event) {
      if (stopped) {
        log.error({ eventId: event.id, eventType: event.type }, 'event outbox closed, event dropped');
        return;
      }
      if (queue.length >= capacity) {
        const oldest = queue.shift();
        if (oldest) {
          log.error(
            { eventId: oldest.event.id, eventType: oldest.event.type },
            'event outbox full, oldest event dropped',
          );
        }
      }
      queue.push({ event, tries: 0 });
      schedule();
    },

    flush,

    size() {
      return queue.length;
    },

    async close() {
      if (closing) {
        return;
      }
      closing = true;
      let timer: NodeJS.Timeout | undefined;
      const limit = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, closeTimeoutMs);
        timer.unref();
      });
      await Promise.race([flush(), limit]);
      clearTimeout(timer);
      stopped = true;
      if (scheduled) {
        clearImmediate(scheduled);
        scheduled = undefined;
      }
      inFlight?.abort();
      if (queue.length > 0) {
        log.error({ dropped: queue.length }, 'event outbox closed with events left');
      }
    },
  };
}
