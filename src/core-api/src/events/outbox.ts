import { isOwnedEventType, type ApiEvent } from '@svix-webhooks-experiment/api-events';
import { startPublishSpan, type EventSpan } from '@svix-webhooks-experiment/tracing';
import type { PutEventsClient, PutEventsEntry, PutEventsResult } from './client.js';
import type { OutboxFile } from './outbox-file.js';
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
  /** Keeps the waiting events across a crash (ADR-0048). Without it, they live in memory only. */
  file?: OutboxFile;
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

/** The AWS cap on the counted bytes of one `PutEvents` request (256 KB). */
export const MAX_REQUEST_BYTES = 262_144;

/** The longest wait between two calls in an outage. */
const MAX_DELAY_MS = 30_000;

/** The entry error codes that name a fault of AWS and not of the entry. They count as an outage (ADR-0048). */
const AWS_FAULTS: ReadonlySet<string> = new Set(['InternalFailure', 'InternalException', 'ThrottlingException']);

/** The fixed bytes AWS counts for an entry's `Time` field. */
const TIME_BYTES = 14;

/**
 * The bytes AWS counts for one entry: the UTF-8 length of `Source`, `DetailType`, and `Detail`, plus 14 for the time.
 * The entries carry no `Resources`. `EventBusName` and `TraceHeader` count nothing.
 */
export function entrySize(entry: PutEventsEntry): number {
  return (
    Buffer.byteLength(entry.Source, 'utf8') +
    Buffer.byteLength(entry.DetailType, 'utf8') +
    Buffer.byteLength(entry.Detail, 'utf8') +
    TIME_BYTES
  );
}

/** An event in the outbox, the number of times the bus refused its entry, and its publish span. */
interface QueuedEvent {
  event: ApiEvent;
  tries: number;
  span: EventSpan;
}

/** A queued event and the entry the current try sends for it. */
interface BatchItem {
  queued: QueuedEvent;
  entry: PutEventsEntry;
}

// An unref'd timer never keeps the process alive on its own.
const unrefSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms).unref();
  });

/**
 * Races `work` against a timer. If the timer fires first, the race settles with `onExpiry`.
 * It always clears the timer. An unref'd timer lets Node exit before the race settles.
 */
async function withDeadline<T>(work: Promise<T>, ms: number, onExpiry: () => T, unref = true): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const expiry = new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      try {
        resolve(onExpiry());
      } catch (error) {
        reject(error);
      }
    }, ms);
    if (unref) {
      timer.unref();
    }
  });
  try {
    return await Promise.race([work, expiry]);
  } finally {
    clearTimeout(timer);
  }
}

/** Whose event it is. The catalogue events of the operator count as one owner. */
const ownerOf = ({ event }: QueuedEvent): string => ('partnerId' in event ? event.partnerId : '');

/** The place of the oldest event of the owner that holds the most, so a busy partner loses its own events first. */
function placeToDrop(queue: readonly QueuedEvent[]): number {
  const counts = new Map<string, number>();
  for (const queued of queue) counts.set(ownerOf(queued), (counts.get(ownerOf(queued)) ?? 0) + 1);
  const most = Math.max(...counts.values());
  return queue.findIndex((queued) => counts.get(ownerOf(queued)) === most);
}

/**
 * The outbox and its drainer. A route enqueues and returns at once.
 * The drainer takes batches from the queue in write order and retries a failure with backoff.
 * A partial failure retries only the failed entries, so a retried entry may reach EventBridge
 * after later entries (ADR-0035). A fault of AWS uses up no try, so an outage drops nothing (ADR-0048).
 */
export function createOutbox(options: OutboxOptions): Outbox {
  const { client, busName, log, file } = options;
  const batchSize = options.batchSize ?? 10;
  const maxTries = options.maxTries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const callTimeoutMs = options.callTimeoutMs ?? 5000;
  const capacity = options.capacity ?? 10_000;
  const closeTimeoutMs = options.closeTimeoutMs ?? 2000;
  const sleep = options.sleep ?? unrefSleep;

  // The process that made a kept event ended its span, so the entry carries the kept header and gets no second span.
  const kept = (file?.kept ?? []).map(
    ({ event, trace }): QueuedEvent => ({
      event,
      tries: 0,
      span: { xrayHeader: trace, run: (work) => work(), end: () => undefined },
    }),
  );
  const queue: QueuedEvent[] = [];
  let draining: Promise<void> | undefined;
  let inFlight: AbortController | undefined;
  // The batch the drainer is sending. close() counts it with the queue, and no event sits in both.
  let inFlightBatch: QueuedEvent[] = [];
  let closing = false;
  let stopped = false;
  // The calls that failed in a row, and the way for close() to end the wait after one.
  let failedCalls = 0;
  // The events of a batch that AWS refused as invalid. Each goes alone, so one bad entry holds up no other.
  let alone = 0;
  let wake = () => undefined as void;

  // Each try sends the same header, so a retried entry stays in the trace of its first try.
  const toEntry = ({ event, span }: QueuedEvent): PutEventsEntry => ({
    Source: 'core-api',
    DetailType: event.type,
    Detail: JSON.stringify(event),
    EventBusName: busName,
    ...(span.xrayHeader === '' ? {} : { TraceHeader: span.xrayHeader }),
  });

  /** Drops an entry over `MAX_REQUEST_BYTES`. AWS refuses that request, so the entry can never send. */
  function dropOversize(queued: QueuedEvent): boolean {
    const size = entrySize(toEntry(queued));
    if (size <= MAX_REQUEST_BYTES) return false;
    const { id: eventId, type: eventType } = queued.event;
    log.error({ eventId, eventType, size }, `event dropped, entry over ${MAX_REQUEST_BYTES} bytes`);
    queued.span.end(true);
    return true;
  }

  /** One `PutEvents` call. A call that runs past `callTimeoutMs` is aborted and counts as thrown. */
  async function putEvents(entries: PutEventsEntry[]): Promise<PutEventsResult> {
    const controller = new AbortController();
    inFlight = controller;
    try {
      const call = client.putEvents(entries, { abortSignal: controller.signal });
      return await withDeadline(call, callTimeoutMs, () => {
        controller.abort();
        throw new Error(`PutEvents timed out after ${callTimeoutMs} ms`);
      });
    } finally {
      inFlight = undefined;
    }
  }

  /**
   * Takes the next batch from the outbox head. It closes the batch before the entry that would pass
   * `batchSize` entries or `MAX_REQUEST_BYTES`. A batch always holds at least one entry.
   */
  function takeBatch(): BatchItem[] {
    const batch: BatchItem[] = [];
    let bytes = 0;
    for (const queued of queue) {
      const entry = toEntry(queued);
      const size = entrySize(entry);
      if (batch.length === (alone > 0 ? 1 : batchSize) || (batch.length > 0 && bytes + size > MAX_REQUEST_BYTES)) {
        break;
      }
      batch.push({ queued, entry });
      bytes += size;
    }
    queue.splice(0, batch.length);
    return batch;
  }

  /** Counts an outage. The log gets the error name only, because the message can hold an account or a URL. */
  function noteOutage(reason: string, waiting: number): void {
    failedCalls += 1;
    if (!stopped) log.error({ reason, waiting }, 'event bus call failed, events wait');
  }

  /** Sends one batch and returns the events to retry. Only a fault of the entry itself uses up a try. */
  async function sendBatch(taken: BatchItem[]): Promise<QueuedEvent[]> {
    const batch = taken.map(({ queued }) => queued);
    const waiting = queue.length + batch.length;
    let results: NonNullable<PutEventsResult['Entries']>;
    try {
      results = (await putEvents(taken.map(({ entry }) => entry))).Entries ?? [];
      if (results.length !== batch.length) throw new Error('The answer lacks a result for each entry.');
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'unknown';
      if (reason !== 'ValidationException') {
        noteOutage(reason, waiting);
      } else if (batch.length > 1) {
        alone = batch.length;
      } else {
        for (const queued of batch) queued.tries += 1;
      }
      return batch;
    }
    const codes = results.map((entry) => entry.ErrorCode);
    batch.forEach((queued, index) => {
      const code = codes[index];
      if (code && !AWS_FAULTS.has(code)) queued.tries += 1;
    });
    const fault = codes.find((code) => code && AWS_FAULTS.has(code));
    if (fault && codes.every(Boolean)) noteOutage(fault, waiting);
    else failedCalls = 0;
    return batch.filter((_queued, index) => Boolean(codes[index]));
  }

  /** Logs and drops each failed event that has used its last try. Returns the events left to retry. */
  function dropSpent(failed: QueuedEvent[]): QueuedEvent[] {
    return failed.filter((queued) => {
      if (queued.tries < maxTries) {
        return true;
      }
      const { id: eventId, type: eventType } = queued.event;
      log.error({ eventId, eventType }, `event dropped after ${maxTries} tries`);
      queued.span.end(true);
      file?.done([eventId]);
      return false;
    });
  }

  /** The wait before the next call. It starts at `baseDelayMs` and doubles with each failure, up to `MAX_DELAY_MS`. */
  function backoffMs(retry: QueuedEvent[]): number {
    const failures = failedCalls > 0 ? failedCalls : Math.max(1, ...retry.map((queued) => queued.tries));
    return Math.min(baseDelayMs * 2 ** (failures - 1), Math.max(baseDelayMs, MAX_DELAY_MS));
  }

  /** Waits for the backoff, or until close() starts. A wait of 30 s would use up the whole final drain. */
  async function pause(ms: number): Promise<void> {
    if (closing) return sleep(Math.min(ms, baseDelayMs));
    await Promise.race([sleep(ms), new Promise<void>((resolve) => (wake = resolve))]);
  }

  /** The drainer. It sends the outbox head in batches until the outbox is empty or closed. */
  async function drain(): Promise<void> {
    while (queue.length > 0 && !stopped) {
      const taken = takeBatch();
      const batch = taken.map(({ queued }) => queued);
      inFlightBatch = batch;
      const failed = await sendBatch(taken).finally(() => {
        inFlightBatch = [];
      });
      const sent = batch.filter((queued) => !failed.includes(queued));
      for (const queued of sent) queued.span.end();
      file?.done(sent.map((queued) => queued.event.id));
      log.info({ sent: sent.length, failed: failed.length }, 'event batch sent');

      if (stopped) {
        // close() aborted this call and counted its events in `dropped`, so their spans end here, once.
        for (const queued of failed) queued.span.end(true);
        return;
      }
      const retry = dropSpent(failed);
      if (batch.length === 1 && retry.length === 0) alone = Math.max(0, alone - 1);
      if (retry.length > 0) {
        // Failed events go back to the head. Later entries may already have reached EventBridge.
        queue.unshift(...retry);
        await pause(backoffMs(retry));
      }
    }
  }

  /** Starts the drainer unless it runs. The first await defers it a turn, so synchronous enqueues share batches. */
  function kick(): void {
    if (draining || stopped) {
      return;
    }
    draining = new Promise<void>((resolve) => setImmediate(resolve))
      .then(drain)
      .catch((error: unknown) => {
        log.error({ err: error instanceof Error ? error.message : String(error) }, 'event drainer failed');
      })
      .finally(() => {
        draining = undefined;
        if (queue.length > 0) {
          kick();
        }
      });
  }

  /** Resolves when the outbox is empty and no call is in flight. */
  async function flush(): Promise<void> {
    while (draining) {
      await draining;
    }
  }

  for (const queued of kept) {
    const { id: eventId, type: eventType } = queued.event;
    // An earlier version wrote this event. The dispatcher refuses it, so this line is its only trace (ADR-0053).
    if (isOwnedEventType(eventType) && !ownerOf(queued)) {
      log.error({ eventId, eventType }, 'kept event names no partner, the dispatcher will refuse it');
    }
    if (dropOversize(queued)) file?.done([eventId]);
    else queue.push(queued);
  }
  if (queue.length > 0) kick();

  return {
    enqueue(event) {
      if (stopped) {
        log.error({ eventId: event.id, eventType: event.type }, 'event outbox closed, event dropped');
        return;
      }
      // The publish span starts here, under the request span that is active in the route.
      const queued: QueuedEvent = { event, tries: 0, span: startPublishSpan(event) };
      if (dropOversize(queued)) return;
      if (queue.length >= capacity) {
        const [oldest] = queue.splice(placeToDrop(queue), 1);
        if (oldest) {
          log.error(
            { eventId: oldest.event.id, eventType: oldest.event.type },
            'event outbox full, oldest event of the largest owner dropped',
          );
          oldest.span.end(true);
          file?.done([oldest.event.id]);
        }
      }
      queue.push(queued);
      file?.add({ event, trace: queued.span.xrayHeader });
      kick();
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
      wake();
      // A ref'd deadline holds the process until the final drain ends. `closeTimeoutMs` caps the wait.
      await withDeadline(flush(), closeTimeoutMs, () => undefined, false);
      stopped = true;
      // The drainer ends the spans of the aborted batch. close() ends the spans of the queue.
      const left = queue.length + inFlightBatch.length;
      inFlight?.abort();
      const isKept = (await file?.close()) ?? false;
      if (left > 0) {
        if (isKept) log.info({ kept: left }, 'event outbox closed, events kept in the file');
        else log.error({ dropped: left }, 'event outbox closed with events left');
        for (const queued of queue) queued.span.end(true);
      }
    },
  };
}
