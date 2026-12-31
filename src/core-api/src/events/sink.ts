import { randomUUID } from 'node:crypto';
import type { ApiEvent, EventType, OwnedEventType } from '@svix-webhooks-experiment/api-events';

/** The interface a route calls to hand over an event. The outbox and the no-op sink both meet it. */
export interface EventSink {
  /** Takes the event and returns at once. A route never awaits the bus. */
  enqueue(event: ApiEvent): void;
  /** Sends what is left, then stops. `app.close()` calls it. */
  close(): Promise<void>;
}

/** The data each event type carries. */
export type EventData<T extends EventType> = Extract<ApiEvent, { type: T }>['data'];

/**
 * Builds a catalogue event with a new UUID `id`. `occurredAt` is the write time the route passes: the record's
 * `createdAt` for a create, its `updatedAt` for an update, and the time of the delete for a delete (ADR-0035).
 */
export function newEvent<T extends Exclude<EventType, OwnedEventType>>(type: T, data: EventData<T>, occurredAt: string): ApiEvent {
  return { id: randomUUID(), type, occurredAt, data } as ApiEvent;
}

/** Builds a customer or order event. `partnerId` is the partner of the record, and the only one that may get it. */
export function newOwnedEvent<T extends OwnedEventType>(
  type: T,
  partnerId: string,
  data: EventData<T>,
  occurredAt: string,
): ApiEvent {
  return { id: randomUUID(), type, partnerId, occurredAt, data } as ApiEvent;
}

/** The sink for the `none` publisher. It discards every event. */
export function createNoopSink(): EventSink & { kind: 'none' } {
  return {
    kind: 'none',
    enqueue() {},
    async close() {},
  };
}
