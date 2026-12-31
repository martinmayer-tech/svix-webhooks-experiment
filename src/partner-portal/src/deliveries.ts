// The delivery log and the checks of each call that sends again (ADR-0055).
import type { Checked, FieldError } from './auth-options.js';
import type { AttemptRecord, MessageRecord, PortalSvix } from './svix-port.js';

const DEFAULT_PAGE = 20;
const MAX_PAGE = 50;
/** A partner needs the start of a response to find a fault. The rest costs bytes on each page. */
const MAX_RESPONSE_CHARACTERS = 1000;
/** Svix refuses to recover messages from before this. */
const MAX_REPLAY_MS = 14 * 24 * 60 * 60 * 1000;
/** How many message reads one partner may hold open at Svix, over all its requests. */
const MESSAGE_READS = 10;

/** Svix 1.105.0 drops the connection on a cursor of any other length, so none may reach it. */
const CURSOR_PATTERN = /^atmpt_[A-Za-z0-9]{27}$/;
const MESSAGE_ID_PATTERN = /^msg_[A-Za-z0-9]{1,64}$/;
const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

/** One text for each connection fault, so no partner learns which internal names or addresses exist (ADR-0050). */
const NO_RESPONSE = 'No HTTP response came.';

/** The words of the contract, by the Svix status number. */
const STATUS_WORDS = ['delivered', 'pending', 'failed', 'sending'] as const;
const DELIVERED = 0;
const STATUS_FILTERS = new Map([
  ['delivered', DELIVERED],
  ['failed', 2],
]);

export interface AttemptQuery {
  limit: number;
  cursor?: string;
  status?: number;
}

export interface AttemptView {
  id: string;
  messageId: string;
  eventId: string | null;
  eventType: string | null;
  status: string;
  statusCode: number | null;
  response: string;
  durationMs: number;
  trigger: 'automatic' | 'manual';
  createdAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const unknownFields = (value: Record<string, unknown>, allowed: string[]): FieldError[] =>
  Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((field) => ({ field, message: 'is not allowed here' }));

export function checkAttemptQuery(query: unknown): Checked<AttemptQuery> {
  const fields = isRecord(query) ? query : {};
  const details = unknownFields(fields, ['limit', 'cursor', 'status']);
  const { limit, cursor, status } = fields;
  const value: AttemptQuery = { limit: DEFAULT_PAGE };
  if (limit !== undefined) {
    if (typeof limit === 'string' && /^[1-9]\d?$/.test(limit) && Number(limit) <= MAX_PAGE) value.limit = Number(limit);
    else details.push({ field: 'limit', message: `must be a whole number from 1 to ${MAX_PAGE}` });
  }
  if (cursor !== undefined) {
    if (typeof cursor === 'string' && CURSOR_PATTERN.test(cursor)) value.cursor = cursor;
    else details.push({ field: 'cursor', message: 'must be the nextCursor of an earlier page' });
  }
  if (status !== undefined) {
    const wanted = typeof status === 'string' ? STATUS_FILTERS.get(status) : undefined;
    if (wanted !== undefined) value.status = wanted;
    else details.push({ field: 'status', message: 'must be delivered or failed' });
  }
  return details.length > 0 ? { ok: false, details } : { ok: true, value };
}

export function checkMessageId(raw: string): Checked<string> {
  if (MESSAGE_ID_PATTERN.test(raw)) return { ok: true, value: raw };
  return { ok: false, details: [{ field: 'messageId', message: 'must look like msg_ followed by letters or digits' }] };
}

/** Reads a date and time with a time zone. A day that no calendar holds gives undefined, where Date rolls over. */
function parseDateTime(value: unknown): Date | undefined {
  const parts = typeof value === 'string' ? DATE_TIME_PATTERN.exec(value) : null;
  if (parts === null) return undefined;
  const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  if (new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) return undefined;
  const date = new Date(parts[0]);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export const SINCE_ISSUE: FieldError = {
  field: 'since',
  message: 'must be a past date and time with a time zone, at most 14 days ago',
};

export function checkReplay(body: unknown): Checked<Date> {
  if (!isRecord(body)) return { ok: false, details: [{ field: 'body', message: 'must be an object' }] };
  const details = unknownFields(body, ['since']);
  const since = parseDateTime(body['since']);
  const age = since === undefined ? -1 : Date.now() - since.getTime();
  if (since === undefined || age < 0 || age > MAX_REPLAY_MS) details.push(SINCE_ISSUE);
  return details.length > 0 || since === undefined ? { ok: false, details } : { ok: true, value: since };
}

/** Checks the type of a test event against the types that the endpoint takes. No types means every type. */
export function checkTestEvent(body: unknown, known: readonly string[], taken: readonly string[]): Checked<string> {
  if (!isRecord(body)) return { ok: false, details: [{ field: 'body', message: 'must be an object' }] };
  const details = unknownFields(body, ['eventType']);
  const eventType = body['eventType'];
  if (typeof eventType !== 'string' || !known.includes(eventType)) {
    details.push({ field: 'eventType', message: 'must be a known event type' });
  } else if (taken.length > 0 && !taken.includes(eventType)) {
    details.push({ field: 'eventType', message: 'must be a type that the endpoint takes' });
  } else if (details.length === 0) {
    return { ok: true, value: eventType };
  }
  return { ok: false, details };
}

/** Cuts by code point, so no letter breaks in two. No code point takes more than two units. */
function cut(text: string): string {
  return [...text.slice(0, 2 * MAX_RESPONSE_CHARACTERS)].slice(0, MAX_RESPONSE_CHARACTERS).join('');
}

function attemptView(attempt: AttemptRecord, message: MessageRecord | undefined): AttemptView {
  return {
    id: attempt.id,
    messageId: attempt.messageId,
    eventId: message?.eventId ?? null,
    eventType: message?.eventType ?? null,
    status: STATUS_WORDS[attempt.status] ?? 'pending',
    statusCode: attempt.statusCode === 0 ? null : attempt.statusCode,
    response: attempt.statusCode === 0 ? NO_RESPONSE : cut(attempt.response),
    durationMs: attempt.durationMs,
    trigger: attempt.manual ? 'manual' : 'automatic',
    createdAt: attempt.createdAt.toISOString(),
  };
}

/** Runs at most `limit` calls at once for each key. The others wait in order. */
export type Gate = <T>(key: string, run: () => Promise<T>) => Promise<T>;

export function createGate(limit = MESSAGE_READS): Gate {
  const lanes = new Map<string, { open: number; waiting: (() => void)[] }>();
  return async (key, run) => {
    const lane = lanes.get(key) ?? { open: 0, waiting: [] };
    lanes.set(key, lane);
    if (lane.open >= limit) await new Promise<void>((resolve) => lane.waiting.push(resolve));
    else lane.open += 1;
    try {
      return await run();
    } finally {
      // A waiting call takes over the place, so the count stays.
      const next = lane.waiting.shift();
      if (next !== undefined) next();
      else if ((lane.open -= 1) === 0) lanes.delete(key);
    }
  };
}

/**
 * True unless the newest attempt did not arrive. A replay to a broken receiver fails, and a failed
 * manual attempt ends the automatic retries of its message in Svix (ADR-0055).
 */
export async function receiverWorks(svix: PortalSvix, partnerId: string, endpointId: string): Promise<boolean> {
  const newest = (await svix.listAttempts(partnerId, endpointId, { limit: 1 }))?.attempts[0];
  return newest === undefined || newest.status === DELIVERED;
}

/** Reads one page. An attempt in Svix names no event type, so each message of the page costs one more read. */
export async function readAttempts(
  svix: PortalSvix,
  gate: Gate,
  partnerId: string,
  endpointId: string,
  query: AttemptQuery,
): Promise<{ data: AttemptView[]; nextCursor: string | null } | undefined> {
  const page = await svix.listAttempts(partnerId, endpointId, query);
  if (page === undefined) return undefined;
  const messages = new Map<string, MessageRecord | undefined>();
  const ids = [...new Set(page.attempts.map((attempt) => attempt.messageId))];
  await Promise.all(
    ids.map(async (id) => messages.set(id, await gate(partnerId, () => svix.getMessage(partnerId, id)))),
  );
  return {
    data: page.attempts.map((attempt) => attemptView(attempt, messages.get(attempt.messageId))),
    nextCursor: page.next ?? null,
  };
}
