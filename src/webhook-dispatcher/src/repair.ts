import type { EventDetail } from './types.js';

export interface Endpoint {
  id: string;
  createdAt: Date;
  disabled?: boolean;
  /** The types that the endpoint takes. None or an empty list means every type. */
  eventTypes?: string[] | null;
  channels?: string[] | null;
}

/** The last try of a message at one endpoint. */
export interface Try {
  /** `done` needs nothing more. An `open` try has no result yet. */
  status: 'done' | 'failed' | 'open';
  nextTry?: Date;
}

export interface RepairApi {
  listEndpoints(appId: string): Promise<Endpoint[]>;
  /** The last try by endpoint id. An endpoint that Svix never tried is absent. */
  listTries(appId: string, eventId: string): Promise<Map<string, Try>>;
  messageTime(appId: string, eventId: string): Promise<Date>;
  resend(appId: string, eventId: string, endpointId: string): Promise<void>;
}

// After a stop, Svix takes up a message that it was working on after 45 s. A minute lets it finish first.
const PATIENCE_MS = 60_000;

function takes(endpoint: Endpoint, type: string): boolean {
  if (endpoint.disabled) return false;
  // The dispatcher names no channel, so Svix sends nothing to an endpoint with a channel filter.
  if (endpoint.channels?.length) return false;
  return !endpoint.eventTypes?.length || endpoint.eventTypes.includes(type);
}

function isForgotten(last: Try | undefined, now: number): boolean {
  if (last === undefined || last.status === 'open') return true;
  return last.status === 'failed' && last.nextTry !== undefined && now - last.nextTry.getTime() > PATIENCE_MS;
}

/**
 * Checks a message that Svix already holds. Svix stores a message before it queues it, so a stop between
 * the two leaves a message that nobody sends (ADR-0068). Resolves with the number of endpoints that get it
 * again, or with undefined when Svix can still be at work on it.
 */
export async function repairMessage(api: RepairApi, appId: string, event: EventDetail, now: number): Promise<number | undefined> {
  const endpoints = (await api.listEndpoints(appId)).filter((endpoint) => takes(endpoint, event.type));
  if (endpoints.length === 0) return 0;
  const tries = await api.listTries(appId, event.id);
  const open = endpoints.filter(({ id }) => isForgotten(tries.get(id), now));
  if (open.length === 0) return 0;
  const sentAt = (await api.messageTime(appId, event.id)).getTime();
  const waiting = open.filter(({ createdAt }) => createdAt.getTime() <= sentAt);
  if (waiting.length === 0) return 0;
  if (now - sentAt < PATIENCE_MS) return undefined;
  for (const { id } of waiting) await api.resend(appId, event.id, id);
  return waiting.length;
}
