import type { EventDetail } from './types.js';
import { isConflict } from './types.js';

export interface SvixMessage {
  eventType: string;
  eventId: string;
  payload: EventDetail;
}

export interface SvixMessageApi {
  listApplicationIds(): Promise<string[]>;
  createMessage(appId: string, message: SvixMessage, idempotencyKey: string): Promise<void>;
}

export type SendOutcome = 'sent' | 'skipped' | 'failed';

export interface SendResult {
  id: string;
  type: string;
  outcome: SendOutcome;
}

export interface Sender {
  sendBatch(events: EventDetail[]): Promise<SendResult[]>;
}

/** Sends one event to one application. True when Svix accepted it or already holds the same event id. */
async function sendToApp(api: SvixMessageApi, appId: string, event: EventDetail): Promise<boolean> {
  const message: SvixMessage = { eventType: event.type, eventId: event.id, payload: event };
  try {
    await api.createMessage(appId, message, event.id);
    return true;
  } catch (error) {
    return isConflict(error);
  }
}

async function sendEvent(api: SvixMessageApi, appIds: string[], event: EventDetail): Promise<SendOutcome> {
  if (appIds.length === 0) return 'skipped';
  for (const appId of appIds) {
    // Stop at the first refusal. The message stays on the queue, and a retry skips the apps that accepted it.
    if (!(await sendToApp(api, appId, event))) return 'failed';
  }
  return 'sent';
}

export function createSender(api: SvixMessageApi): Sender {
  return {
    async sendBatch(events) {
      let appIds: string[];
      try {
        appIds = await api.listApplicationIds();
      } catch {
        return events.map((event) => ({ id: event.id, type: event.type, outcome: 'failed' }));
      }
      const results: SendResult[] = [];
      for (const event of events) {
        const outcome = await sendEvent(api, appIds, event);
        results.push({ id: event.id, type: event.type, outcome });
      }
      return results;
    },
  };
}
