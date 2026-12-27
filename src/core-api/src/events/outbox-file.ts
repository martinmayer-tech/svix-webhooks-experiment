import { createHash } from 'node:crypto';
// The default import lets a test replace one call to act as a disk fault.
import fs from 'node:fs';
import { connect, createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { EVENT_TYPES, type ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { EventLog } from './outbox.js';

/** A waiting event, and the X-Ray header of its publish span. The header is empty with tracing off. */
export interface KeptEvent {
  event: ApiEvent;
  trace: string;
}

/**
 * The file that holds each waiting event, one JSON line for each step (ADR-0048). An add line holds
 * `event` and `trace`. A done line holds `done`, a list of ids. No method fails on a disk fault.
 */
export interface OutboxFile {
  /** The events that the last process left, in write order. */
  readonly kept: KeptEvent[];
  add(item: KeptEvent): void;
  done(ids: string[]): void;
  /** Closes the file and frees it for the next process. Resolves to true if the file holds every waiting event. */
  close(): Promise<boolean>;
}

export interface OutboxFileOptions {
  maxBytes?: number;
  now?: () => number;
}

const MAX_BYTES = 64 * 1024 * 1024;
const RETRY_MS = 5000;
const OWNER_ONLY = 0o600;
const CHUNK_BYTES = 1024 * 1024;

/** The errors name the setting only, because a path can hold a private name (ADR-0043). */
const CANNOT_WRITE = 'EVENT_OUTBOX_FILE must name a file that core-api can write.';
const IN_USE = 'EVENT_OUTBOX_FILE names a file that another core-api process uses.';

const eventTypes: ReadonlySet<unknown> = new Set(EVENT_TYPES);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const errorCode = (error: unknown) => (isObject(error) && typeof error['code'] === 'string' ? error['code'] : 'unknown');

/** Applies one line to the waiting events. Returns false for a line that is not an add line or a done line. */
function applyLine(text: string, waiting: Map<string, KeptEvent>): boolean {
  let line: unknown;
  try {
    line = JSON.parse(text);
  } catch {
    return false;
  }
  if (!isObject(line)) return false;
  const { event, trace, done } = line;
  if (Array.isArray(done)) {
    for (const id of done) waiting.delete(String(id));
    return true;
  }
  if (!isObject(event) || typeof trace !== 'string') return false;
  const { id, type, occurredAt, data } = event;
  if (typeof id !== 'string' || !eventTypes.has(type) || typeof occurredAt !== 'string' || !isObject(data)) return false;
  waiting.set(id, { event: event as unknown as ApiEvent, trace });
  return true;
}

/** Reads the waiting events. A last line with no line end is a write that a crash cut, so it counts as no damage. */
function readWaiting(path: string): { waiting: Map<string, KeptEvent>; damaged: number } {
  const waiting = new Map<string, KeptEvent>();
  let damaged = 0;
  const bytes = fs.existsSync(path) ? fs.readFileSync(path) : Buffer.alloc(0);
  for (let start = 0; start < bytes.length; ) {
    const end = bytes.indexOf(0x0a, start);
    const text = bytes.toString('utf8', start, end === -1 ? bytes.length : end);
    if (!applyLine(text, waiting) && end !== -1) damaged += 1;
    start = end === -1 ? bytes.length : end + 1;
  }
  return { waiting, damaged };
}

const listen = (server: Server, path: string) =>
  new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(path, () => {
      server.off('error', reject);
      resolve();
    });
  });

const answers = (path: string) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(path);
    socket.once('connect', () => resolve(true)).once('error', () => resolve(false));
    socket.once('connect', () => socket.destroy());
  });

/**
 * Holds the file for this process through a Unix socket in the temp folder. The system stops a
 * listener when its process dies, so a socket that nobody answers on is free to take.
 */
async function takeFile(path: string): Promise<Server> {
  const name = createHash('sha256').update(path).digest('hex').slice(0, 24);
  const socketPath = join(tmpdir(), `core-api-outbox-${name}.sock`);
  const open = async () => {
    const server = createServer((socket) => socket.destroy());
    await listen(server, socketPath);
    return server.unref();
  };
  try {
    return await open();
  } catch (error) {
    if (errorCode(error) !== 'EADDRINUSE') throw error;
    if (await answers(socketPath)) throw new Error(IN_USE, { cause: error });
    fs.rmSync(socketPath, { force: true });
    return open();
  }
}

/** The one real path of the file, so two names of it share one guard. */
function realPath(path: string): string {
  return fs.existsSync(path) ? fs.realpathSync(path) : join(fs.realpathSync(dirname(path)), basename(path));
}

function writeAll(fd: number, text: string): number {
  const bytes = Buffer.from(text, 'utf8');
  for (let sent = 0; sent < bytes.length; ) sent += fs.writeSync(fd, bytes, sent);
  return bytes.length;
}

/**
 * Opens the outbox file, and reads the events that the last process left. It throws a fixed error
 * when this process cannot use the file.
 */
export async function openOutboxFile(name: string, log: EventLog, options: OutboxFileOptions = {}): Promise<OutboxFile> {
  const maxBytes = options.maxBytes ?? MAX_BYTES;
  const now = options.now ?? Date.now;

  let path: string;
  try {
    path = realPath(name);
  } catch {
    throw new Error(CANNOT_WRITE);
  }
  const guard = await takeFile(path);

  let fd: number | undefined;
  let size = 0;
  let sizeLimit = maxBytes;
  let retryAt: number | undefined;
  let closed = false;
  let waiting = new Map<string, KeptEvent>();

  /** Replaces the file with one that holds the waiting events only. A crash leaves the old file or the whole new one. */
  function rewrite(): void {
    const draft = `${path}.tmp`;
    fs.rmSync(draft, { force: true });
    const next = fs.openSync(draft, 'ax', OWNER_ONLY);
    let bytes = 0;
    try {
      let chunk = '';
      for (const item of waiting.values()) {
        chunk += `${JSON.stringify(item)}\n`;
        if (chunk.length > CHUNK_BYTES) {
          bytes += writeAll(next, chunk);
          chunk = '';
        }
      }
      bytes += writeAll(next, chunk);
      fs.fsyncSync(next);
      fs.renameSync(draft, path);
    } catch (error) {
      fs.closeSync(next);
      throw error;
    }
    if (fd !== undefined) fs.closeSync(fd);
    fd = next;
    size = bytes;
    sizeLimit = Math.max(maxBytes, 2 * bytes);
  }

  /** Runs one step on the file. After a fault, it waits 5 s and then writes a fresh file in place of the step. */
  function change(step: (fd: number) => void): void {
    if (closed || (retryAt !== undefined && now() < retryAt)) return;
    try {
      if (retryAt !== undefined || fd === undefined) {
        rewrite();
        retryAt = undefined;
        log.info({ waiting: waiting.size }, 'event outbox file works again');
        return;
      }
      step(fd);
      if (size > sizeLimit) rewrite();
    } catch (error) {
      if (retryAt === undefined) {
        log.error({ code: errorCode(error) }, 'event outbox file fault, events wait in memory only');
      }
      retryAt = now() + RETRY_MS;
    }
  }

  try {
    const read = readWaiting(path);
    waiting = read.waiting;
    if (read.damaged > 0) {
      fs.copyFileSync(path, `${path}.damaged`);
      fs.chmodSync(`${path}.damaged`, OWNER_ONLY);
      log.error({ kept: waiting.size, damaged: read.damaged }, 'event outbox file read, damaged lines skipped');
    } else {
      log.info({ kept: waiting.size, damaged: 0 }, 'event outbox file read');
    }
    rewrite();
  } catch {
    guard.close();
    throw new Error(CANNOT_WRITE);
  }

  return {
    kept: [...waiting.values()],

    add(item) {
      waiting.set(item.event.id, item);
      change((open) => {
        size += writeAll(open, `${JSON.stringify(item)}\n`);
      });
    },

    done(ids) {
      if (ids.length === 0) return;
      for (const id of ids) waiting.delete(id);
      change((open) => {
        if (waiting.size > 0) {
          size += writeAll(open, `${JSON.stringify({ done: ids })}\n`);
          return;
        }
        fs.ftruncateSync(open, 0);
        size = 0;
      });
    },

    async close() {
      if (retryAt !== undefined) {
        retryAt = 0;
        change(() => undefined);
      }
      closed = true;
      if (fd !== undefined) fs.closeSync(fd);
      fd = undefined;
      await new Promise<void>((resolve) => guard.close(() => resolve()));
      return retryAt === undefined;
    },
  };
}
