import { createHash, randomBytes } from 'node:crypto';
// The default import lets a test replace one call to act as a disk fault.
import fs from 'node:fs';
import { connect, createServer, type Server } from 'node:net';
import { basename, dirname, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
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
  retryMs?: number;
  /** The folder of the guard socket. The default is the folder of the file. */
  guardFolder?: string | undefined;
}

const MAX_BYTES = 64 * 1024 * 1024;
const RETRY_MS = 5000;
const REPEAT_MS = 60_000;
const OWNER_ONLY = 0o600;
const CHUNK_BYTES = 1024 * 1024;
/** The longest socket path that both Linux and macOS take. */
const MAX_SOCKET_PATH = 103;
/** How long a start waits to see whether another start took the guard. */
const SETTLE_MS = 100;

/** The errors name the setting only, because a path can hold a private name (ADR-0043). */
const CANNOT_WRITE = 'EVENT_OUTBOX_FILE must name a file that core-api can write.';
const NO_GUARD =
  'EVENT_OUTBOX_FILE must be in a local folder that core-api can write, with a path under 80 bytes.';
const NO_GUARD_FOLDER =
  'EVENT_OUTBOX_GUARD_FOLDER must be a local folder that core-api can write, with a path under 80 bytes.';
const IN_USE = 'EVENT_OUTBOX_FILE names a file that another core-api process uses.';

const eventTypes: ReadonlySet<unknown> = new Set(EVENT_TYPES);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const errorCode = (error: unknown) => (isObject(error) && typeof error['code'] === 'string' ? error['code'] : 'unknown');

/** Applies one line to the waiting events. Returns false for a line that is not an add line or a done line. */
function applyLine(bytes: Buffer, waiting: Map<string, KeptEvent>): boolean {
  let line: unknown;
  try {
    line = JSON.parse(bytes.toString('utf8'));
  } catch {
    return false;
  }
  if (!isObject(line)) return false;
  const { event, trace, done } = line;
  if (Array.isArray(done)) {
    if (!done.every((id) => typeof id === 'string')) return false;
    for (const id of done) waiting.delete(id);
    return true;
  }
  if (!isObject(event) || typeof trace !== 'string') return false;
  const { id, type, occurredAt, data } = event;
  if (typeof id !== 'string' || !eventTypes.has(type) || typeof occurredAt !== 'string' || !isObject(data)) return false;
  waiting.set(id, { event: event as unknown as ApiEvent, trace });
  return true;
}

/** Whether the bytes start as `core-api` starts a line. A crash can cut its last line anywhere. */
function isCutLine(bytes: Buffer): boolean {
  const start = bytes.subarray(0, 9).toString('latin1');
  return ['{"event":', '{"done":['].some((head) => head.startsWith(start));
}

interface FileContent {
  waiting: Map<string, KeptEvent>;
  damaged: number;
  /** The bytes up to the end of the last whole line. */
  size: number;
}

/** Reads the waiting events. A last line that a crash cut counts as no damage, because nobody got an answer for it. */
function readWaiting(fd: number): FileContent {
  const waiting = new Map<string, KeptEvent>();
  const bytes = fs.readFileSync(fd);
  let damaged = 0;
  let size = 0;
  for (let end = bytes.indexOf(0x0a); end !== -1; end = bytes.indexOf(0x0a, size)) {
    if (!applyLine(bytes.subarray(size, end), waiting)) damaged += 1;
    size = end + 1;
  }
  if (size < bytes.length && !isCutLine(bytes.subarray(size))) damaged += 1;
  return { waiting, damaged, size };
}

const listen = (server: Server, path: string) =>
  new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(path, () => {
      server.off('error', reject);
      resolve();
    });
  });

/** Whether a process listens on the socket. An error that does not prove a dead socket counts as yes. */
const answers = (path: string) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(path);
    socket.once('connect', () => {
      resolve(true);
      socket.destroy();
    });
    socket.once('error', (error) => resolve(!['ECONNREFUSED', 'ENOENT'].includes(String(errorCode(error)))));
  });

/** Names one socket on disk. A later socket can get the same inode, so the change time counts too. */
function identity(path: string): string | undefined {
  const stat = fs.statSync(path, { bigint: true, throwIfNoEntry: false });
  return stat && `${stat.ino}:${stat.birthtimeNs}`;
}

/**
 * Holds the file for this process through a Unix socket, and returns the way to free it. The socket sits
 * beside the file, or in the guard folder when the file sits on a shared disk (ADR-0062).
 * The system stops a listener when its process dies, so a socket that nobody answers on is free to
 * take. A rename replaces it in one step. Two starts can both do that, so each one looks again after
 * a short wait, and only the last one keeps the file.
 */
async function takeFile(path: string, guardFolder: string | undefined): Promise<() => Promise<void>> {
  const folder = guardFolder ?? dirname(path);
  const noGuard = guardFolder === undefined ? NO_GUARD : NO_GUARD_FOLDER;
  const hash = createHash('sha256').update(path).digest('hex').slice(0, 8);
  const shared = join(folder, `.outbox-${hash}.sock`);
  const own = join(folder, `.outbox-${hash}.${randomBytes(2).toString('hex')}`);
  // Node cuts a longer path short, and then two files share one guard.
  if (Buffer.byteLength(shared) > MAX_SOCKET_PATH) throw new Error(noGuard);
  if (await answers(shared)) throw new Error(IN_USE);

  const server = createServer((socket) => socket.destroy());
  try {
    await listen(server, own);
  } catch (error) {
    throw new Error(noGuard, { cause: error });
  }
  server.unref();
  const id = identity(own);
  // The listener frees its own name when it closes, so a lost guard never removes the socket of the winner.
  const free = async () => {
    if (identity(shared) === id) fs.rmSync(shared, { force: true });
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
  if (await answers(shared)) {
    await free();
    throw new Error(IN_USE);
  }
  fs.renameSync(own, shared);
  await wait(SETTLE_MS);
  if (identity(shared) !== id) {
    await free();
    throw new Error(IN_USE);
  }
  return free;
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

/** Writes the items in chunks, so a long list never makes one huge string. Returns the bytes written. */
function writeItems(fd: number, items: Iterable<KeptEvent>): number {
  let bytes = 0;
  let chunk = '';
  for (const item of items) {
    chunk += `${JSON.stringify(item)}\n`;
    if (chunk.length > CHUNK_BYTES) {
      bytes += writeAll(fd, chunk);
      chunk = '';
    }
  }
  return bytes + writeAll(fd, chunk);
}

/** Keeps a copy of a damaged file for the operator, under a name that no file has. */
function copyDamaged(path: string): void {
  const copy = `${path}.damaged-${Date.now()}`;
  try {
    fs.copyFileSync(path, copy, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(copy, OWNER_ONLY);
  } catch (error) {
    if (errorCode(error) !== 'EEXIST') fs.rmSync(copy, { force: true });
    throw error;
  }
}

/**
 * Opens the outbox file, and reads the events that the last process left. It throws a fixed error
 * when this process cannot use the file.
 */
export async function openOutboxFile(name: string, log: EventLog, options: OutboxFileOptions = {}): Promise<OutboxFile> {
  const maxBytes = options.maxBytes ?? MAX_BYTES;
  const retryMs = options.retryMs ?? RETRY_MS;

  let path: string;
  try {
    path = realPath(name);
  } catch {
    throw new Error(CANNOT_WRITE);
  }
  const free = await takeFile(path, options.guardFolder);

  let fd: number | undefined;
  /** The bytes of the whole lines in the file. */
  let size = 0;
  let sizeLimit = maxBytes;
  /** Set after a fault that can leave part of a line, so the next change writes a fresh file. */
  let isBroken = false;
  let retry: NodeJS.Timeout | undefined;
  let waiting = new Map<string, KeptEvent>();
  /** The waiting events with no add line in the file, and the ids in the file that need a done line. */
  const unsaved = new Set<string>();
  const undone = new Set<string>();

  /** Replaces the file with one that holds the waiting events only. A crash leaves the old file or the whole new one. */
  function rewrite(): void {
    const draft = `${path}.tmp`;
    fs.rmSync(draft, { force: true });
    const next = fs.openSync(draft, 'ax', OWNER_ONLY);
    let bytes: number;
    try {
      bytes = writeItems(next, waiting.values());
      fs.fsyncSync(next);
      fs.renameSync(draft, path);
    } catch (error) {
      fs.closeSync(next);
      fs.rmSync(draft, { force: true });
      throw error;
    }
    if (fd !== undefined) fs.closeSync(fd);
    fd = next;
    size = bytes;
    sizeLimit = Math.max(maxBytes, 2 * bytes);
    isBroken = false;
  }

  /** Appends what the file lacks. After a fault it cuts the file back to whole lines. */
  function append(open: number): void {
    const items = [...unsaved].flatMap((id) => waiting.get(id) ?? []);
    try {
      let bytes = writeItems(open, items);
      if (undone.size > 0) bytes += writeAll(open, `${JSON.stringify({ done: [...undone] })}\n`);
      size += bytes;
    } catch (error) {
      isBroken = true;
      fs.ftruncateSync(open, size);
      isBroken = false;
      throw error;
    }
  }

  let loggedAt: number | undefined;

  /** Brings the file up to date. After a fault it tries again every `retryMs`, and never throws. It logs a fault that stays once a minute, so its alarm stays on. */
  function save(): void {
    if (fd === undefined) return;
    const isRetry = retry !== undefined;
    clearTimeout(retry);
    retry = undefined;
    try {
      if (waiting.size === 0) {
        fs.ftruncateSync(fd, 0);
        size = 0;
        isBroken = false;
      } else if (isBroken) {
        rewrite();
      } else {
        append(fd);
      }
      unsaved.clear();
      undone.clear();
      if (size > sizeLimit) rewrite();
      loggedAt = undefined;
      if (isRetry) log.info({ waiting: waiting.size }, 'event outbox file works again');
    } catch (error) {
      if (loggedAt === undefined || Date.now() - loggedAt >= REPEAT_MS) {
        loggedAt = Date.now();
        log.error({ code: errorCode(error) }, 'event outbox file fault, events wait in memory only');
      }
      retry = setTimeout(save, retryMs).unref();
    }
  }

  try {
    fd = fs.openSync(path, 'a+', OWNER_ONLY);
    fs.fchmodSync(fd, OWNER_ONLY);
    const content = readWaiting(fd);
    ({ waiting, size } = content);
    sizeLimit = Math.max(maxBytes, 2 * size);
    if (content.damaged > 0) {
      copyDamaged(path);
      rewrite();
      log.error({ kept: waiting.size, damaged: content.damaged }, 'event outbox file read, damaged lines skipped');
    } else {
      // This needs no free disk space, so a full disk never stops a start.
      if (waiting.size === 0) size = 0;
      fs.ftruncateSync(fd, size);
      log.info({ kept: waiting.size, damaged: 0 }, 'event outbox file read');
    }
  } catch {
    if (fd !== undefined) fs.closeSync(fd);
    await free();
    throw new Error(CANNOT_WRITE);
  }

  return {
    kept: [...waiting.values()],

    add(item) {
      waiting.set(item.event.id, item);
      unsaved.add(item.event.id);
      if (retry === undefined) save();
    },

    done(ids) {
      if (ids.length === 0) return;
      for (const id of ids) {
        waiting.delete(id);
        if (!unsaved.delete(id)) undone.add(id);
      }
      if (retry === undefined) save();
    },

    async close() {
      if (retry !== undefined) save();
      const isSaved = retry === undefined;
      clearTimeout(retry);
      if (fd !== undefined) fs.closeSync(fd);
      fd = undefined;
      await free();
      return isSaved;
    },
  };
}
