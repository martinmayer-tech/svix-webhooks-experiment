import type { FastifyBaseLogger } from 'fastify';

/** When each undo try runs, counted from the failed create (ADR-0042). */
export const DEFAULT_UNDO_WAITS_MS: readonly number[] = [0, 1000, 5000, 15000];

/** Each open undo holds a timer, so an outage of Svix can't fill the memory (REQ-2105). */
export const MAX_OPEN_UNDOS = 500;

/** The longest a reply waits for the first try, and the longest a stop waits for all its undos. */
const MAX_HOLD_MS = 1000;
/** On a stop, a create still in flight gets this long to end by itself. The rest of the 1 s is for its delete. */
const SETTLE_MS = 500;
const UNDO_FAILED_LINE = 'webhook service undo failed';
const UNCONFIRMED_LINE = 'webhook service create unconfirmed';

/** A create and the steps that finish it, with what its undo needs. */
export interface CreateTarget {
  /** The logger of the request. The undo outlives the request. */
  log: FastifyBaseLogger;
  createOperation: string;
  deleteOperation: string;
  /** Absent for an application until Svix has answered with its id. */
  partnerId?: string | undefined;
  /** Deletes the record by the `uid` of this request. False means Svix holds no such record now. */
  remove: () => Promise<boolean>;
}

export interface TrackedCreate {
  /**
   * Starts the undo of a create that ended with no answer. It resolves when the reply may go out, and
   * never rejects. After a timeout the reply has waited long enough, so the undo skips its first try.
   */
  lost(timedOut: boolean): Promise<void>;
  /** Ends the tracking. The request has finished the record or has undone it. */
  done(): void;
}

export interface UndoRunner {
  /** Makes a create known before the portal sends it, so a stop can't miss it. Throws after a stop. */
  track(target: CreateTarget): TrackedCreate;
  /** Ends every open create and undo within 1 s. Each one deletes its record or logs one line. */
  stop(): Promise<void>;
}

interface OpenUndo {
  target: CreateTarget;
  tried: boolean;
  /** What the last try gave. A new undo counts as failed until a try ends. */
  last: 'not found' | { svixStatus?: number | undefined };
}

/** The Svix status of a mapped fault. The fault text never leaves this module. */
function svixStatusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('svixStatus' in error)) return undefined;
  return typeof error.svixStatus === 'number' ? error.svixStatus : undefined;
}

function operationOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('operation' in error)) return undefined;
  return typeof error.operation === 'string' ? error.operation : undefined;
}

/**
 * Runs the undo of a half-done Svix change (ADR-0036). A failed undo logs one line with the
 * operation and the Svix status, never the Svix text, and the caller still rethrows the first error.
 */
export async function undoQuietly(log: FastifyBaseLogger, undo: () => Promise<unknown>, partnerId?: string): Promise<void> {
  try {
    await undo();
  } catch (error) {
    log.error({ operation: operationOf(error), svixStatus: svixStatusOf(error), partnerId }, UNDO_FAILED_LINE);
  }
}

/** Resolves when the promise settles or the time is up, and leaves no timer behind. */
async function atMost(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([promise, new Promise((resolve) => (timer = setTimeout(resolve, ms)))]);
  clearTimeout(timer);
}

/** Holds the open undos of one portal (ADR-0042). */
export function createUndoRunner(waitsMs: readonly number[]): UndoRunner {
  const open = new Map<OpenUndo, Promise<void>>();
  /** Each create in flight, with a promise that resolves when its request has ended it. */
  const creating = new Map<CreateTarget, Promise<void>>();
  const wakers = new Set<() => void>();
  let stopped = false;

  /** Waits, unless a stop ends the wait early. */
  function pause(ms: number): Promise<void> {
    if (stopped || ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const wake = () => {
        clearTimeout(timer);
        wakers.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, ms);
      wakers.add(wake);
    });
  }

  /** Ends an undo that did not delete its record, with one line. A second call logs nothing. */
  function report(undo: OpenUndo): void {
    if (!open.delete(undo)) return;
    const { log, createOperation, deleteOperation, partnerId } = undo.target;
    if (undo.last === 'not found') {
      // Svix holds no such record now, but it may still apply the create later.
      log.warn({ operation: createOperation, partnerId }, UNCONFIRMED_LINE);
      return;
    }
    log.error({ operation: deleteOperation, svixStatus: undo.last.svixStatus, partnerId }, UNDO_FAILED_LINE);
  }

  async function run(undo: OpenUndo, waits: readonly number[], firstTryEnded: () => void): Promise<void> {
    const failedAt = performance.now();
    for (const wait of waits) {
      await pause(failedAt + wait - performance.now());
      // A stop allows one try to an undo that had none, and no more to any other.
      if (stopped && undo.tried) break;
      undo.tried = true;
      try {
        if (await undo.target.remove()) {
          open.delete(undo);
          firstTryEnded();
          return;
        }
        undo.last = 'not found';
      } catch (error) {
        undo.last = { svixStatus: svixStatusOf(error) };
      }
      firstTryEnded();
    }
    report(undo);
  }

  async function start(target: CreateTarget, timedOut: boolean): Promise<void> {
    const undo: OpenUndo = { target, tried: false, last: {} };
    let firstTryEnded: () => void = () => undefined;
    const firstTry = new Promise<void>((resolve) => (firstTryEnded = resolve));
    // The map entry comes first, since `run` can report before it returns.
    open.set(undo, firstTry);
    const running = run(undo, timedOut ? waitsMs.slice(1) : waitsMs, firstTryEnded);
    if (open.has(undo)) open.set(undo, running);
    if (!timedOut) await atMost(Promise.race([firstTry, running]), MAX_HOLD_MS);
  }

  return {
    track(target) {
      if (stopped) throw new Error('The portal has stopped, so it sends no create.');
      let settle: () => void = () => undefined;
      creating.set(target, new Promise((resolve) => (settle = resolve)));
      const done = () => {
        creating.delete(target);
        settle();
      };
      return {
        async lost(timedOut) {
          // A stop has taken the target over once it left the map.
          if (!creating.has(target)) return;
          done();
          if (open.size >= MAX_OPEN_UNDOS) {
            target.log.warn({ operation: target.createOperation, partnerId: target.partnerId }, UNCONFIRMED_LINE);
            return;
          }
          await start(target, timedOut);
        },
        done,
      };
    },

    async stop() {
      const endsAt = performance.now() + MAX_HOLD_MS;
      stopped = true;
      for (const wake of [...wakers]) wake();
      if (creating.size > 0) await atMost(Promise.all(creating.values()), SETTLE_MS);
      // The clients of these creates are gone, and Svix may hold their records. Each gets one delete.
      for (const target of [...creating.keys()]) {
        creating.delete(target);
        void start(target, false);
      }
      if (open.size > 0) await atMost(Promise.all(open.values()), endsAt - performance.now());
      // A try that is still in flight gave no result, so its undo counts as failed.
      for (const undo of [...open.keys()]) {
        undo.last = {};
        report(undo);
      }
    },
  };
}
