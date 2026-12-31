import { isOwnedEventType } from '@svix-webhooks-experiment/api-events';
import { recordSvixMessageId } from '@svix-webhooks-experiment/tracing';
import { repairMessage, ResendMemory, type RepairApi } from './repair.js';
import type { EventDetail } from './types.js';
import { isConflict } from './types.js';

export interface SvixMessage {
  eventType: string;
  eventId: string;
  payload: EventDetail;
}

export interface SvixMessageApi extends RepairApi {
  listApplicationIds(): Promise<string[]>;
  /** Resolves with the Svix message id when the API returns one. */
  createMessage(appId: string, message: SvixMessage): Promise<string | void>;
}

export type SendOutcome = 'sent' | 'skipped' | 'failed';

export interface SendResult {
  id: string;
  type: string;
  outcome: SendOutcome;
  /** The number of endpoints that get a forgotten message again. Absent when none does. */
  resent?: number;
}

/** Runs one event's Svix calls in that event's context, such as its process span. */
export type EventScope = <T>(event: EventDetail, work: () => Promise<T>) => Promise<T>;

export interface Sender {
  sendBatch(events: EventDetail[], scope?: EventScope): Promise<SendResult[]>;
}

const noScope: EventScope = (_event, work) => work();

/**
 * Sends one event to one application. Resolves with the number of endpoints that get it again, which is 0
 * on the normal path. Resolves with undefined when the event must stay on the queue.
 */
async function sendToApp(api: SvixMessageApi, appId: string, event: EventDetail, now: () => number, memory: ResendMemory): Promise<number | undefined> {
  const message: SvixMessage = { eventType: event.type, eventId: event.id, payload: event };
  try {
    const messageId = await api.createMessage(appId, message);
    if (typeof messageId === 'string') recordSvixMessageId(messageId);
    return 0;
  } catch (error) {
    if (!isConflict(error)) return undefined;
  }
  // Svix holds the message already, which does not prove that it sent it (ADR-0068).
  try {
    return await repairMessage(api, appId, event, now(), memory);
  } catch {
    return undefined;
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

export function createSender(api: SvixMessageApi, maxInFlight = DEFAULT_MAX_IN_FLIGHT, now: () => number = Date.now): Sender {
  const memory = new ResendMemory();
  return {
    async sendBatch(events, scope = noScope) {
      let appIds: string[];
      try {
        appIds = await api.listApplicationIds();
      } catch {
        return events.map((event) => ({ id: event.id, type: event.type, outcome: 'failed' }));
      }
      // One call per event and target. A retry after a failure meets 409 at the apps that hold it already.
      const pairs = events.flatMap((event, index) => targetsOf(event, appIds).map((appId) => ({ event, index, appId })));
      const answers = await mapWithLimit(pairs, maxInFlight, ({ event, appId }) =>
        scope(event, () => sendToApp(api, appId, event, now, memory)),
      );
      const results = events.map((event): SendResult => ({ id: event.id, type: event.type, outcome: 'skipped' }));
      for (const [position, { index }] of pairs.entries()) {
        const result = results[index] as SendResult;
        const resent = answers[position];
        if (result.outcome !== 'failed') result.outcome = resent === undefined ? 'failed' : 'sent';
        if (resent) result.resent = (result.resent ?? 0) + resent;
      }
      return results;
    },
  };
}
