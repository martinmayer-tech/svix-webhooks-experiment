import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { UpstreamError } from './errors.js';

export type EventTypeName = (typeof EVENT_TYPES)[number];
type Resource = 'product' | 'category' | 'customer' | 'order';

export interface StoredEvent {
  id: string;
  eventId: string;
  eventType: EventTypeName;
  occurredAt: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

export interface WebhookView extends StoredEvent {
  resource: Resource;
  action: string;
  subjectId: string;
}

export interface Stats {
  total: number;
  byEventType: Record<string, number>;
}

/** The receiver list reply. */
export interface EventList {
  data: StoredEvent[];
  nextCursor: string | null;
  stats: Stats;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isEventType(value: unknown): value is EventTypeName {
  return typeof value === 'string' && (EVENT_TYPES as readonly string[]).includes(value);
}

function isStoredEvent(value: unknown): value is StoredEvent {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['eventId'] === 'string' &&
    isEventType(value['eventType']) &&
    typeof value['occurredAt'] === 'string' &&
    typeof value['receivedAt'] === 'string' &&
    isRecord(value['data'])
  );
}

function isWholeNumber(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min;
}

/** Stats as the receiver contract holds them: a total from 0, and a count from 1 for each type present. */
function isStats(value: unknown): value is Stats {
  return (
    isRecord(value) &&
    isWholeNumber(value['total'], 0) &&
    isRecord(value['byEventType']) &&
    Object.entries(value['byEventType']).every(
      ([eventType, count]) => isEventType(eventType) && isWholeNumber(count, 1),
    )
  );
}

function isNextCursor(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

/** Checks a receiver list reply. Anything else is an upstream error. */
export function parseEventList(operation: string, body: unknown): EventList {
  if (
    !isRecord(body) ||
    !Array.isArray(body['data']) ||
    !body['data'].every(isStoredEvent) ||
    !isNextCursor(body['nextCursor']) ||
    !isStats(body['stats'])
  ) {
    throw new UpstreamError(operation, 'unexpected list reply');
  }
  return { data: body['data'], nextCursor: body['nextCursor'], stats: body['stats'] };
}

/** Checks a receiver read reply. Anything else is an upstream error. */
export function parseStoredEvent(operation: string, body: unknown): StoredEvent {
  if (!isStoredEvent(body)) throw new UpstreamError(operation, 'unexpected read reply');
  return body;
}

/** `data.id`, or `data.order.id` for `order.status-changed`. */
function subjectIdOf(event: StoredEvent): string | undefined {
  const subject = event.eventType === 'order.status-changed' ? event.data['order'] : event.data;
  return isRecord(subject) && typeof subject['id'] === 'string' ? subject['id'] : undefined;
}

/** Builds the webhook view: the stored event plus resource, action, and subjectId. */
export function toWebhookView(operation: string, event: StoredEvent): WebhookView {
  const subjectId = subjectIdOf(event);
  if (subjectId === undefined) {
    throw new UpstreamError(operation, 'event has no subject id');
  }
  const [resource, action] = event.eventType.split('.') as [Resource, string];
  const { id, eventId, eventType, occurredAt, receivedAt, data } = event;
  return { id, eventId, eventType, occurredAt, receivedAt, data, resource, action, subjectId };
}
