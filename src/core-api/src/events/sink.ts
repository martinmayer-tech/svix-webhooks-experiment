import { randomUUID } from 'node:crypto';
import type { ApiEvent, EventType } from '@svix-webhooks-experiment/api-events';

/** The interface a route calls to hand over an event. The outbox and the no-op sink both meet it. */
export interface EventSink {
  /** Takes the event and returns at once. A route never awaits the bus. */
  enqueue(event: ApiEvent): void;
  /** Sends what is left, then stops. `app.close()` calls it. */
  close(): Promise<void>;
}

/** The data each event type carries. */
export type EventData<T extends EventType> = Extract<ApiEvent, { type: T }>['data'];

/** Builds an event with a new UUID `id` and the current time as `occurredAt`. */
export function newEvent<T extends EventType>(type: T, data: EventData<T>): ApiEvent {
  return { id: randomUUID(), type, occurredAt: new Date().toISOString(), data } as ApiEvent;
}

/** The sink for the `none` publisher. It discards every event. */
export function createNoopSink(): EventSink & { kind: 'none' } {
  return {
    kind: 'none',
    enqueue() {},
    async close() {},
  };
}
