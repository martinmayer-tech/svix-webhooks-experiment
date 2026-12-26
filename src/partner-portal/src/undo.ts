import type { FastifyBaseLogger } from 'fastify';

/** When each undo try runs, counted from the failed create (ADR-0042). */
export const DEFAULT_UNDO_WAITS_MS: readonly number[] = [0, 1000, 5000, 15000];

/** The longest a reply waits for the first try, and the longest a stop waits for a try in flight. */
const MAX_HOLD_MS = 1000;
const UNDO_FAILED_LINE = 'webhook service undo failed';
const UNCONFIRMED_LINE = 'webhook service create unconfirmed';

/** A create that ended with no answer, so Svix may or may not hold its record. */
export interface LostCreate {
  /** The logger of the request. The undo outlives the request. */
  log: FastifyBaseLogger;
  createOperation: string;
  deleteOperation: string;
  /** Absent for an application, since no partner id exists yet. */
  partnerId?: string;
  /** The create ran into the time limit, so its reply has waited long enough. */
  timedOut: boolean;
  /** Deletes the record by the `uid` of this request. False means Svix holds no such record now. */
  remove: () => Promise<boolean>;
}

export interface UndoRunner {
  /** Starts the undo. It resolves when the reply may go out, and never rejects. */
  start(lost: LostCreate): Promise<void>;
  /** Ends every open undo and logs the ones that did not delete their record. */
  stop(): Promise<void>;
}

interface OpenUndo {
  lost: LostCreate;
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
    const { log, createOperation, deleteOperation, partnerId } = undo.lost;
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
      if (stopped) break;
      try {
        if (await undo.lost.remove()) {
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

  return {
    async start(lost) {
      const undo: OpenUndo = { lost, last: {} };
      let firstTryEnded: () => void = () => undefined;
      const firstTry = new Promise<void>((resolve) => (firstTryEnded = resolve));
      // The map entry comes first, since `run` can report before it returns.
      open.set(undo, firstTry);
      const running = run(undo, lost.timedOut ? waitsMs.slice(1) : waitsMs, firstTryEnded);
      if (open.has(undo)) open.set(undo, running);
      if (!lost.timedOut) await atMost(Promise.race([firstTry, running]), MAX_HOLD_MS);
    },

    async stop() {
      stopped = true;
      for (const wake of [...wakers]) wake();
      if (open.size > 0) await atMost(Promise.all(open.values()), MAX_HOLD_MS);
      // A try that is still in flight gave no result, so its undo counts as failed.
      for (const undo of [...open.keys()]) {
        undo.last = {};
        report(undo);
      }
    },
  };
}
