import { isOwnedEventType } from '@svix-webhooks-experiment/api-events';
import { recordSvixMessageId } from '@svix-webhooks-experiment/tracing';
import type { EventDetail } from './types.js';
import { isConflict } from './types.js';

export interface SvixMessage {
  eventType: string;
  eventId: string;
  payload: EventDetail;
}

export interface SvixMessageApi {
  listApplicationIds(): Promise<string[]>;
  /** Resolves with the Svix message id when the API returns one. */
  createMessage(appId: string, message: SvixMessage, idempotencyKey: string): Promise<string | void>;
}

export type SendOutcome = 'sent' | 'skipped' | 'failed';

export interface SendResult {
  id: string;
  type: string;
  outcome: SendOutcome;
}

/** Runs one event's Svix calls in that event's context, such as its process span. */
export type EventScope = <T>(event: EventDetail, work: () => Promise<T>) => Promise<T>;

export interface Sender {
  sendBatch(events: EventDetail[], scope?: EventScope): Promise<SendResult[]>;
}

const noScope: EventScope = (_event, work) => work();

/** Sends one event to one application. True when Svix accepted it or already holds the same event id. */
async function sendToApp(api: SvixMessageApi, appId: string, event: EventDetail): Promise<boolean> {
  const message: SvixMessage = { eventType: event.type, eventId: event.id, payload: event };
  try {
    const messageId = await api.createMessage(appId, message, event.id);
    if (typeof messageId === 'string') recordSvixMessageId(messageId);
    return true;
  } catch (error) {
    return isConflict(error);
  }
}

// A one-at-a-time loop grows the delay with each partner. An unbounded burst overloads Svix.
// With 20 ms of network delay to Svix, 32 calls send three times as fast as 8 (ADR-0049).
export const DEFAULT_MAX_IN_FLIGHT = 32;

/** Runs `work` on each item with at most `limit` calls in flight. Results keep input order. */
async function mapWithLimit<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index] as T);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * The applications that may get an event. A customer or order event goes to its own partner only, and an
 * event with no known partner goes to nobody. A catalogue event goes to every application (ADR-0053).
 */
function targetsOf(event: EventDetail, appIds: string[]): string[] {
  if (!isOwnedEventType(event.type)) return appIds;
  return appIds.filter((appId) => appId === event.partnerId);
}

export function createSender(api: SvixMessageApi, maxInFlight = DEFAULT_MAX_IN_FLIGHT): Sender {
  return {
    async sendBatch(events, scope = noScope) {
      let appIds: string[];
      try {
        appIds = await api.listApplicationIds();
      } catch {
        return events.map((event) => ({ id: event.id, type: event.type, outcome: 'failed' }));
      }
      // One call per event and target. A retry after a failure meets 409 at the apps that accepted it.
      const pairs = events.flatMap((event, index) => targetsOf(event, appIds).map((appId) => ({ event, index, appId })));
      const accepted = await mapWithLimit(pairs, maxInFlight, ({ event, appId }) =>
        scope(event, () => sendToApp(api, appId, event)),
      );
      const outcomes = events.map((): SendOutcome => 'skipped');
      for (const [position, { index }] of pairs.entries()) {
        if (outcomes[index] !== 'failed') outcomes[index] = accepted[position] ? 'sent' : 'failed';
      }
      return events.map((event, index) => ({ id: event.id, type: event.type, outcome: outcomes[index] ?? 'failed' }));
    },
  };
}
