import { EVENT_TYPES, loadSchema, type EventType } from '@svix-webhooks-experiment/api-events';
import { isConflict } from './types.js';

export interface EventTypeBody {
  name: string;
  description: string;
  schemas: { '1': object };
}

export interface EventTypeApi {
  create(body: EventTypeBody): Promise<void>;
  update(name: string, body: EventTypeBody): Promise<void>;
}

export interface RegistryOptions {
  sleep?: (ms: number) => Promise<void>;
  maxTries?: number;
}

const DESCRIPTIONS: Record<EventType, string> = {
  'product.created': 'A product was created.',
  'product.updated': 'A product was updated.',
  'product.deleted': 'A product was deleted.',
  'category.created': 'A category was created.',
  'category.updated': 'A category was updated.',
  'category.deleted': 'A category was deleted.',
  'customer.created': 'A customer was created.',
  'customer.updated': 'A customer was updated.',
  'customer.deleted': 'A customer was deleted.',
  'order.created': 'An order was created.',
  'order.status-changed': 'An order changed status.',
};

const DEFAULT_MAX_TRIES = 5;
const FIRST_BACKOFF_MS = 500;

export function eventTypeBodies(): EventTypeBody[] {
  return EVENT_TYPES.map((type) => ({
    name: type,
    description: DESCRIPTIONS[type],
    schemas: { '1': loadSchema(type) },
  }));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Create first. Svix answers 409 when the type exists, so update it with the same body.
async function upsertAll(api: EventTypeApi, bodies: EventTypeBody[]): Promise<void> {
  for (const body of bodies) {
    try {
      await api.create(body);
    } catch (error) {
      if (!isConflict(error)) throw error;
      await api.update(body.name, body);
    }
  }
}

/**
 * Creates or updates the event types in Svix. A failed attempt retries the whole run, waiting 500 ms
 * and doubling the wait, up to `maxTries` tries. The final error names no token and no Svix detail.
 */
export async function registerEventTypes(api: EventTypeApi, options: RegistryOptions = {}): Promise<void> {
  const sleep = options.sleep ?? defaultSleep;
  const maxTries = options.maxTries ?? DEFAULT_MAX_TRIES;
  const bodies = eventTypeBodies();
  for (let attempt = 1; ; attempt += 1) {
    try {
      await upsertAll(api, bodies);
      return;
    } catch {
      if (attempt >= maxTries) {
        throw new Error(`Event type registration failed after ${maxTries} tries.`);
      }
      await sleep(FIRST_BACKOFF_MS * 2 ** (attempt - 1));
    }
  }
}
