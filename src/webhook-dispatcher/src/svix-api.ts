import { Svix, type MessageIn } from 'svix';
import type { EventTypeBody, EventTypeApi } from './registry.js';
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

// Svix pages applications with an iterator. Read every page, so no application is missed.
async function listApplicationIds(svix: Svix): Promise<string[]> {
  const ids: string[] = [];
  let iterator: string | null = null;
  for (;;) {
    const page = await svix.application.list({ iterator });
    for (const app of page.data) ids.push(app.id);
    if (page.done || page.iterator === null) return ids;
    iterator = page.iterator;
  }
}

/** Builds the Svix event type and message APIs. Svix's ApiException keeps the HTTP status in `code`. */
export function createSvixApis(serverUrl: string, token: string): SvixApis {
  const svix = new Svix(token, { serverUrl, requestTimeout: REQUEST_TIMEOUT_MS, numRetries: NUM_RETRIES });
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
      listApplicationIds: () => listApplicationIds(svix),
      async createMessage(appId, message, idempotencyKey) {
        const created = await svix.message.create(appId, toMessageIn(message), { idempotencyKey });
        return created.id;
      },
    },
  };
}
