import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { EventSpan, TracedEvent } from '@svix-webhooks-experiment/tracing';
import { buildApp } from '../../src/app.js';
import type { PutEventsClient, PutEventsEntry } from '../../src/events/client.js';
import { createOutbox, type EventLog } from '../../src/events/outbox.js';
import type { EventSink } from '../../src/events/sink.js';

/** Each `end` call on a publish span, keyed by event id. The value lists the `failed` flag of each call. */
const spanEnds = new Map<string, boolean[]>();

vi.mock('@svix-webhooks-experiment/tracing', async (importOriginal) => {
  const original = await importOriginal<typeof import('@svix-webhooks-experiment/tracing')>();
  return {
    ...original,
    startPublishSpan(event: TracedEvent): EventSpan {
      const span = original.startPublishSpan(event);
      const ends: boolean[] = [];
      spanEnds.set(event.id, ends);
      return {
        xrayHeader: span.xrayHeader,
        run: (work) => span.run(work),
        end(failed) {
          ends.push(failed === true);
          span.end(failed);
        },
      };
    },
  };
});

const API_KEY = 'req-1301-key';
const HEADERS = { 'x-api-key': API_KEY };

function deletedEvent(n: number): ApiEvent & { n: number } {
  return {
    id: randomUUID(),
    type: 'product.deleted',
    occurredAt: new Date().toISOString(),
    data: { id: randomUUID() },
    n,
  } as ApiEvent & { n: number };
}

interface LogLine {
  fields: Record<string, unknown>;
  message: string;
}

function recordingLog(): EventLog & { errors: LogLine[] } {
  const errors: LogLine[] = [];
  return {
    errors,
    info: () => undefined,
    error: (fields, message) => errors.push({ fields: fields as Record<string, unknown>, message }),
  };
}

describe('req-1301-core-api-event-outbox', () => {
  it('req-1301-core-api-event-outbox: AC-1 a timed-out close logs every dropped event', async () => {
    const log = recordingLog();
    const calls: PutEventsEntry[][] = [];
    // A call that hangs until close() aborts it.
    const client: PutEventsClient = {
      putEvents: (entries, options) =>
        new Promise((_resolve, reject) => {
          calls.push(entries);
          options?.abortSignal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    };
    const outbox = createOutbox({ client, busName: 'bus', log, closeTimeoutMs: 50, sleep: async () => undefined });
    const events = Array.from({ length: 12 }, (_, n) => deletedEvent(n));
    for (const event of events) outbox.enqueue(event);
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toHaveLength(10);

    await outbox.close();
    await new Promise((resolve) => setTimeout(resolve, 50));

    const closed = log.errors.filter((line) => line.message === 'event outbox closed with events left');
    expect(closed).toEqual([{ fields: { dropped: 12 }, message: 'event outbox closed with events left' }]);
    expect(log.errors).toHaveLength(1);
    for (const event of events) {
      expect(spanEnds.get(event.id)).toEqual([true]);
    }
  });

  it('req-1301-core-api-event-outbox: AC-2 each event carries its record write time', async () => {
    const events: ApiEvent[] = [];
    const sink: EventSink = { enqueue: (event) => events.push(event), close: async () => undefined };
    const app = await buildApp({ apiKeys: [API_KEY], events: sink });
    try {
      const created = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers: HEADERS,
        payload: { name: 'p', price: { amount: 1, currency: 'GBP' } },
      });
      expect(created.statusCode).toBe(201);
      const product = created.json<{ id: string }>();
      await Promise.all(
        Array.from({ length: 300 }, (_, i) =>
          app.inject({
            method: 'PATCH',
            url: `/api/v1/products/${product.id}`,
            headers: HEADERS,
            payload: { name: `n${i}` },
          }),
        ),
      );
      const before = Date.now();
      const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/products/${product.id}`, headers: HEADERS });
      const after = Date.now();
      expect(deleted.statusCode).toBe(204);

      expect(events).toHaveLength(302);
      const [create, ...rest] = events;
      const remove = rest.pop()!;
      expect(create!.type).toBe('product.created');
      expect(create!.occurredAt).toBe((create!.data as { createdAt: string }).createdAt);
      for (const update of rest) {
        expect(update.type).toBe('product.updated');
        expect(update.occurredAt).toBe((update.data as { updatedAt: string }).updatedAt);
      }
      expect(remove.type).toBe('product.deleted');
      const deletedAt = Date.parse(remove.occurredAt);
      expect(deletedAt).toBeGreaterThanOrEqual(before);
      // The delete time follows the last write, which may run ahead of the clock.
      const lastWrite = Math.max(after, ...rest.map((update) => Date.parse(update.occurredAt)));
      expect(deletedAt).toBeLessThanOrEqual(lastWrite + 1);
      for (const update of rest) {
        expect(deletedAt).toBeGreaterThan(Date.parse(update.occurredAt));
      }
    } finally {
      await app.close();
    }
  });

  it.each([
    { path: 'categories', type: 'category', payload: () => ({ name: 'c', slug: `s-${randomUUID()}` }), patch: { name: 'c2' } },
    { path: 'customers', type: 'customer', payload: () => ({ partnerId: 'app_2test', name: 'c', email: `${randomUUID()}@example.com` }), patch: { name: 'c2' } },
    { path: 'products', type: 'product', payload: () => ({ name: 'p', price: { amount: 1, currency: 'GBP' } }), patch: { name: 'p2' } },
  ])('req-1301-core-api-event-outbox: AC-2 a $type delete time comes after its last write', async ({ path, type, payload, patch }) => {
    const events: ApiEvent[] = [];
    const sink: EventSink = { enqueue: (event) => events.push(event), close: async () => undefined };
    const app = await buildApp({ apiKeys: [API_KEY], events: sink });
    try {
      for (let round = 0; round < 10; round++) {
        events.length = 0;
        const created = await app.inject({ method: 'POST', url: `/api/v1/${path}`, headers: HEADERS, payload: payload() });
        expect(created.statusCode).toBe(201);
        const { id } = created.json<{ id: string }>();
        // Odd rounds delete straight after the create; even rounds run updates first.
        if (round % 2 === 0) {
          await Promise.all(
            Array.from({ length: 50 }, () =>
              app.inject({ method: 'PATCH', url: `/api/v1/${path}/${id}`, headers: HEADERS, payload: patch }),
            ),
          );
        }
        const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/${path}/${id}`, headers: HEADERS });
        expect(deleted.statusCode).toBe(204);
        const remove = events.pop()!;
        expect(remove.type).toBe(`${type}.deleted`);
        for (const earlier of events) {
          expect(Date.parse(remove.occurredAt)).toBeGreaterThan(Date.parse(earlier.occurredAt));
        }
      }
    } finally {
      await app.close();
    }
  });

  it('req-1301-core-api-event-outbox: AC-3 a retried entry arrives after later entries, as the docs say', async () => {
    const delivered: number[] = [];
    let call = 0;
    const client: PutEventsClient = {
      async putEvents(entries) {
        call += 1;
        const Entries = entries.map((entry) => {
          const n = (JSON.parse(entry.Detail) as { n: number }).n;
          if (call === 1 && n === 0) return { ErrorCode: 'InternalFailure' };
          delivered.push(n);
          return { EventId: randomUUID() };
        });
        return { FailedEntryCount: call === 1 ? 1 : 0, Entries };
      },
    };
    const outbox = createOutbox({ client, busName: 'bus', log: recordingLog(), sleep: async () => undefined });
    for (let n = 0; n < 3; n++) outbox.enqueue(deletedEvent(n));
    await outbox.flush();
    expect(delivered).toEqual([1, 2, 0]);

    const doc = await readFile(new URL('../../docs/data-contract.md', import.meta.url), 'utf8');
    expect(doc).toContain('A retried entry may arrive after later entries');
    expect(doc).not.toContain('The outbox keeps write order, and a retry puts failed events back at the head.');
  });
});
