/** One kept message, as the read API serves it. */
export interface StoredEvent {
  id: string;
  eventId: string;
  eventType: string;
  occurredAt: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

export interface EventStats {
  total: number;
  byEventType: Record<string, number>;
}

export interface PageQuery {
  limit: number;
  eventType?: string;
  /** Only events received before this sequence number are returned. Undefined starts from the newest. */
  before?: number;
}

export interface Page {
  events: StoredEvent[];
  /** The sequence number to pass back as the cursor, or undefined on the last page. */
  nextSeq: number | undefined;
}

interface Entry {
  seq: number;
  event: StoredEvent;
}

/**
 * The receiver's event store. It is keyed by svix-id and keeps insertion order.
 * It holds at most `maxEvents` entries, and the oldest leaves first when it is full.
 * Only the receiver writes to it.
 */
export class EventStore {
  private readonly entries = new Map<string, Entry>();
  private readonly counts = new Map<string, number>();
  private nextSeq = 1;

  constructor(private readonly maxEvents: number) {}

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): StoredEvent | undefined {
    return this.entries.get(id)?.event;
  }

  add(event: StoredEvent): void {
    if (this.entries.size >= this.maxEvents) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.remove(oldest.value);
    }
    this.entries.set(event.id, { seq: this.nextSeq, event });
    this.nextSeq += 1;
    this.counts.set(event.eventType, (this.counts.get(event.eventType) ?? 0) + 1);
  }

  stats(): EventStats {
    return {
      total: this.entries.size,
      byEventType: Object.fromEntries(this.counts),
    };
  }

  /** Returns events newest first, filtered by type and starting before the cursor position. */
  page(query: PageQuery): Page {
    const events: StoredEvent[] = [];
    let lastSeq: number | undefined;
    for (const entry of Array.from(this.entries.values()).reverse()) {
      if (query.before !== undefined && entry.seq >= query.before) continue;
      if (query.eventType !== undefined && entry.event.eventType !== query.eventType) continue;
      // One match past the page proves that another page exists, so the cursor points at the last event kept.
      if (events.length === query.limit) return { events, nextSeq: lastSeq };
      events.push(entry.event);
      lastSeq = entry.seq;
    }
    return { events, nextSeq: undefined };
  }

  private remove(id: string): void {
    const entry = this.entries.get(id);
    if (entry === undefined) return;
    this.entries.delete(id);
    const remaining = (this.counts.get(entry.event.eventType) ?? 0) - 1;
    if (remaining > 0) {
      this.counts.set(entry.event.eventType, remaining);
    } else {
      this.counts.delete(entry.event.eventType);
    }
  }
}

const CURSOR_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Encodes a receipt position as an opaque cursor string. */
export function encodeCursor(seq: number): string {
  return Buffer.from(JSON.stringify({ s: seq }), 'utf8').toString('base64url');
}

/** Decodes a cursor back to its receipt position. Anything else gives undefined. */
export function decodeCursor(raw: string): number | undefined {
  if (!CURSOR_PATTERN.test(raw)) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined;
  const seq = (parsed as { s?: unknown }).s;
  return typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 1 ? seq : undefined;
}
