import { MessageStatus, Svix, type MessageEndpointOut, type MessageIn } from 'svix';
import type { EventTypeBody, EventTypeApi } from './registry.js';
import type { Try } from './repair.js';
import type { SvixMessage, SvixMessageApi } from './sender.js';

// One SDK call makes one HTTP try of at most 5 s, so a hung Svix fails within 6 s (ADR-0038).
// The SDK default of 2 retries gave each try its own timeout and stalled the poll loop for 15 s.
// SQS redelivery replaces the SDK retries.
const REQUEST_TIMEOUT_MS = 5000;
const NUM_RETRIES = 0;

export interface SvixApis {
  eventTypes: EventTypeApi;
  messages: SvixMessageApi;
}

function toMessageIn(message: SvixMessage): MessageIn {
  return { eventType: message.eventType, eventId: message.eventId, payload: message.payload };
}

// Far above any real application count. A Svix that never ends its pages fails the call instead of stalling the poll loop.
const MAX_PAGES = 1000;

// Svix pages each list with an iterator. Read every page, so no entry is missed.
// A repeated iterator or more than MAX_PAGES pages rejects, and the sender counts that as a Svix fault.
async function readAll<T>(list: (iterator: string | null) => Promise<{ data: T[]; done: boolean; iterator: string | null }>): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let iterator: string | null = null;
  for (let pages = 1; ; pages += 1) {
    const page = await list(iterator);
    items.push(...page.data);
    if (page.done || page.iterator === null) return items;
    if (seen.has(page.iterator)) throw new Error('Svix repeated a page iterator');
    if (pages >= MAX_PAGES) throw new Error(`Svix gave more than ${MAX_PAGES} pages`);
    seen.add(page.iterator);
    iterator = page.iterator;
  }
}

const TRY_STATUS: Record<MessageStatus, Try['status']> = {
  [MessageStatus.Success]: 'done',
  [MessageStatus.Canceled]: 'done',
  [MessageStatus.Fail]: 'failed',
  [MessageStatus.Pending]: 'open',
  [MessageStatus.Sending]: 'open',
};

function toTry({ status, nextAttempt }: MessageEndpointOut): Try {
  return { status: TRY_STATUS[status], ...(nextAttempt ? { nextTry: nextAttempt } : {}) };
}

/** Builds the Svix event type and message APIs. Svix's ApiException keeps the HTTP status in `code`. */
export function createSvixApis(serverUrl: string, token: string): SvixApis {
  const svix = new Svix(token, {
    serverUrl,
    requestTimeout: REQUEST_TIMEOUT_MS,
    numRetries: NUM_RETRIES,
    // A redirect could send the body to a host that no setting names, in clear text (ADR-0047).
    fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
  });
  return {
    eventTypes: {
      async create(body: EventTypeBody) {
        await svix.eventType.create({ name: body.name, description: body.description, schemas: body.schemas });
      },
      async update(name: string, body: EventTypeBody) {
        await svix.eventType.upsert(name, { description: body.description, schemas: body.schemas });
      },
    },
    messages: {
      listApplicationIds: async () => (await readAll((iterator) => svix.application.list({ iterator }))).map(({ id }) => id),
      // No idempotency key of our own. Svix keeps the answer of a key for 12 hours, so a replayed event would
      // get that answer and no check. The event id refuses a repeat already (ADR-0068).
      async createMessage(appId, message) {
        return (await svix.message.create(appId, toMessageIn(message))).id;
      },
      listEndpoints: (appId) => readAll((iterator) => svix.endpoint.list(appId, { iterator })),
      async listTries(appId, eventId) {
        const tried = await readAll((iterator) => svix.messageAttempt.listAttemptedDestinations(appId, eventId, { iterator }));
        return new Map(tried.map((destination) => [destination.id, toTry(destination)]));
      },
      messageTime: async (appId, eventId) => (await svix.message.get(appId, eventId)).timestamp,
      async resend(appId, eventId, endpointId) {
        await svix.messageAttempt.resend(appId, eventId, endpointId);
      },
    },
  };
}
