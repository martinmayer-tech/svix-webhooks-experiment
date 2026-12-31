import { describe, expect, it } from 'vitest';
import {
  createSender,
  type SvixMessage,
  type SvixMessageApi,
} from '../../src/sender.js';
import type { EventDetail } from '../../src/types.js';

const EVENT_ID = '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77';
const SECOND_EVENT_ID = '0a8e3b6c-2d4f-4a1b-9e7c-5f3d2b1a0c99';
const PRODUCT_ID = '7e4a1c2b-9d3f-4b8e-a6c5-3f2e1d0c9b8a';
const TIMESTAMP = '2026-12-12T03:00:00.000Z';

// A catalogue event, since an owned event goes to one application only (ADR-0053).
function productCreated(id: string): EventDetail {
  return {
    id,
    type: 'product.created',
    occurredAt: TIMESTAMP,
    data: {
      id: PRODUCT_ID,
      name: 'Tea',
      price: { amount: 100, currency: 'GBP' },
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    },
  };
}

interface CreateCall {
  appId: string;
  message: SvixMessage;
  idempotencyKey: string;
}

// A fake Svix message API. `onCreate` runs for each create call and may throw to simulate a Svix response.
function fakeMessageApi(
  apps: string[],
  onCreate: (call: CreateCall) => void | Promise<void> = () => undefined,
  listError?: Error,
) {
  const creates: CreateCall[] = [];
  const counts = { list: 0 };
  const api: SvixMessageApi = {
    async listApplicationIds() {
      counts.list += 1;
      if (listError) throw listError;
      return [...apps];
    },
    async createMessage(appId, message, idempotencyKey) {
      const call = { appId, message, idempotencyKey };
      creates.push(call);
      await onCreate(call);
    },
  };
  return { api, creates, counts };
}

function conflict(): Error {
  return Object.assign(new Error('conflict'), { code: 409 });
}

describe('req-303-svix-sender: the sender creates one message per event and application', () => {
  it('req-303-svix-sender: AC-1 fan-out gives each of 2 applications one message with the event type, id and detail as payload', async () => {
    const { api, creates } = fakeMessageApi(['app_a', 'app_b']);
    const sender = createSender(api);
    const event = productCreated(EVENT_ID);

    const results = await sender.sendBatch([event]);

    expect(creates).toHaveLength(2);
    expect(creates[0]).toEqual({
      appId: 'app_a',
      message: { eventType: 'product.created', eventId: EVENT_ID, payload: event },
      idempotencyKey: EVENT_ID,
    });
    expect(creates[1]).toEqual({
      appId: 'app_b',
      message: { eventType: 'product.created', eventId: EVENT_ID, payload: event },
      idempotencyKey: EVENT_ID,
    });
    expect(results).toEqual([{ id: EVENT_ID, type: 'product.created', outcome: 'sent' }]);
  });

  it('req-303-svix-sender: AC-2 a 409 for a repeated eventId counts as sent, so both calls report success', async () => {
    const seen = new Set<string>();
    const { api } = fakeMessageApi(['app_a'], (call) => {
      if (seen.has(call.message.eventId)) throw conflict();
      seen.add(call.message.eventId);
    });
    const sender = createSender(api);
    const event = productCreated(EVENT_ID);

    const first = await sender.sendBatch([event]);
    const second = await sender.sendBatch([event]);

    expect(first[0]?.outcome).toBe('sent');
    expect(second[0]?.outcome).toBe('sent');
  });

  it('req-303-svix-sender: AC-3 with no application, the sender makes no create call and counts the event as skipped', async () => {
    const { api, creates } = fakeMessageApi([]);
    const sender = createSender(api);

    const results = await sender.sendBatch([productCreated(EVENT_ID)]);

    expect(creates).toEqual([]);
    expect(results).toEqual([{ id: EVENT_ID, type: 'product.created', outcome: 'skipped' }]);
  });

  it('req-303-svix-sender: the application list is read once per batch, not once per event', async () => {
    const { api, counts } = fakeMessageApi(['app_a']);
    const sender = createSender(api);

    await sender.sendBatch([productCreated(EVENT_ID), productCreated(SECOND_EVENT_ID)]);

    expect(counts.list).toBe(1);
  });

  it('req-303-svix-sender: a failed application list marks every event in the batch as failed', async () => {
    const { api, creates } = fakeMessageApi([], () => undefined, new Error('listing failed'));
    const sender = createSender(api);

    const results = await sender.sendBatch([productCreated(EVENT_ID), productCreated(SECOND_EVENT_ID)]);

    expect(creates).toEqual([]);
    expect(results.map((result) => result.outcome)).toEqual(['failed', 'failed']);
  });

  it('req-303-svix-sender: a non-409 error for one application marks the event failed, even when the other application accepted it', async () => {
    const { api } = fakeMessageApi(['app_a', 'app_b'], (call) => {
      if (call.appId === 'app_b') throw new Error('500 internal error');
    });
    const sender = createSender(api);

    const results = await sender.sendBatch([productCreated(EVENT_ID)]);

    expect(results[0]?.outcome).toBe('failed');
  });

  it('req-303-svix-sender: at most 8 create calls are in flight, and every application still gets every event', async () => {
    const apps = Array.from({ length: 20 }, (_, index) => `app_${index}`);
    let inFlight = 0;
    let peak = 0;
    const created: string[] = [];
    const api: SvixMessageApi = {
      async listApplicationIds() {
        return apps;
      },
      async createMessage(appId, message) {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setImmediate(resolve));
        created.push(`${appId}:${message.eventId}`);
        inFlight -= 1;
      },
    };

    const results = await createSender(api, 8).sendBatch([productCreated(EVENT_ID), productCreated(SECOND_EVENT_ID)]);

    expect(peak).toBeLessThanOrEqual(8);
    expect(peak).toBeGreaterThan(1);
    expect(created).toHaveLength(40);
    expect(results.map((result) => result.outcome)).toEqual(['sent', 'sent']);
  });

  it('req-303-svix-sender: results keep the input order', async () => {
    const { api } = fakeMessageApi(['app_a']);
    const sender = createSender(api);

    const results = await sender.sendBatch([productCreated(EVENT_ID), productCreated(SECOND_EVENT_ID)]);

    expect(results.map((result) => result.id)).toEqual([EVENT_ID, SECOND_EVENT_ID]);
  });
});
