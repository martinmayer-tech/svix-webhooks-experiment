import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createConsumer, type ConsumerOptions } from '../../src/consumer.js';
import { createSender, type SvixMessageApi } from '../../src/sender.js';
import type { EventDetail } from '../../src/types.js';
import { NO_ENDPOINTS } from './no-repair.js';

// The last two differ from `app_2` by one letter and by case, so a loose match fails.
const APPS = ['app_1', 'app_2', 'app_3', 'app_22', 'APP_2'];
const deleted = (type: string, partnerId?: string): EventDetail => ({
  id: randomUUID(),
  type,
  ...(partnerId === undefined ? {} : { partnerId }),
  occurredAt: '2026-12-31T09:00:00.000Z',
  data: { id: randomUUID() },
});

function recordingApi() {
  const sent: [string, string][] = [];
  const api: SvixMessageApi = {
    ...NO_ENDPOINTS,
    listApplicationIds: async () => APPS,
    createMessage: async (appId, message) => void sent.push([appId, message.eventId]),
  };
  return { api, sent };
}

/** Runs one batch through the real consumer and sender. */
async function runBatch(events: EventDetail[]) {
  const { api, sent } = recordingApi();
  const errors: [object, string][] = [];
  const removed: string[] = [];
  const queue: ConsumerOptions['queue'] = {
    receive: async () =>
      events.map((event, index) => ({
        messageId: `m${index}`,
        receiptHandle: `r${index}`,
        body: JSON.stringify({ source: 'core-api', 'detail-type': event.type, detail: event }),
      })),
    delete: async (handle) => void removed.push(handle),
  };
  const logger = { info: () => {}, error: (fields: object, message: string) => void errors.push([fields, message]) };
  const counts = await createConsumer({ queue, sender: createSender(api), logger, waitSeconds: 0 }).runOnce();
  return { counts, sent, errors, removed };
}

describe('req-2205-routed-dispatch: an owned event makes one Svix message, at its partner', () => {
  it('AC-1, AC-3: a mixed batch sends the owned event to its partner and the catalogue event to all, in input order', async () => {
    const { api, sent } = recordingApi();
    const [catalogue, owned] = [deleted('product.deleted'), deleted('customer.deleted', 'app_2')];
    const results = await createSender(api).sendBatch([catalogue, owned, catalogue]);
    expect(results.map((result) => [result.id, result.outcome])).toEqual([catalogue, owned, catalogue].map((event) => [event.id, 'sent']));
    expect(sent.filter(([, id]) => id === owned.id)).toEqual([['app_2', owned.id]]);
    expect(sent.filter(([, id]) => id === catalogue.id).map(([app]) => app)).toEqual([...APPS, ...APPS]);
  });

  it('AC-1: one failed event does not change the result of its neighbours', async () => {
    const { api } = recordingApi();
    const events = [deleted('customer.deleted', 'app_1'), deleted('customer.deleted', 'app_2'), deleted('product.deleted')];
    const failing: SvixMessageApi = {
      ...api,
      createMessage: async (_app, message) => {
        if (message.eventId === events[1]?.id) throw new Error('down');
      },
    };
    const results = await createSender(failing).sendBatch(events);
    expect(results.map((result) => result.outcome)).toEqual(['sent', 'failed', 'sent']);
  });

  it('AC-2: an event of an unknown partner reaches nobody, stays on the queue (REQ-2901), and logs its id', async () => {
    const event = deleted('customer.deleted', 'app_9');
    const { counts, sent, errors, removed } = await runBatch([event]);
    expect(sent).toEqual([]);
    expect(counts).toMatchObject({ sent: 0, skipped: 0, failed: 1, invalid: 0 });
    expect(removed).toEqual([]);
    expect(errors).toEqual([[{ id: event.id, type: event.type }, 'no application for the partner, message kept for retry']]);
  });

  it('AC-2: an owned event with no partner reaches nobody, also when it skips the schema check', async () => {
    const event = deleted('customer.deleted');
    const { counts, sent } = await runBatch([event]);
    expect(sent).toEqual([]);
    expect(counts).toMatchObject({ invalid: 1, failed: 1, sent: 0 });
    const direct = recordingApi();
    expect((await createSender(direct.api).sendBatch([event]))[0]?.outcome).toBe('skipped');
    expect(direct.sent).toEqual([]);
  });
});
