import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import { buildApp } from '../../src/app.js';
import type { PutEventsClient, PutEventsEntry, PutEventsResult } from '../../src/events/client.js';
import { createOutbox, entrySize, MAX_REQUEST_BYTES, type EventLog } from '../../src/events/outbox.js';

const busName = 'core-api-test-bus';
const AWS_LIMIT = 262_144;

/** The AWS rule, written apart from the code under test: UTF-8 bytes of Source, DetailType, Detail, plus 14. */
function awsSize(entries: PutEventsEntry[]): number {
  return entries.reduce(
    (sum, entry) =>
      sum +
      Buffer.byteLength(entry.Source, 'utf8') +
      Buffer.byteLength(entry.DetailType, 'utf8') +
      Buffer.byteLength(entry.Detail, 'utf8') +
      14,
    0,
  );
}

/** A fake client that records each call and refuses a call over 262,144 counted bytes, as AWS does. */
function sizeCheckingClient(): PutEventsClient & { calls: PutEventsEntry[][]; sizes: number[] } {
  const calls: PutEventsEntry[][] = [];
  const sizes: number[] = [];
  return {
    calls,
    sizes,
    async putEvents(entries: PutEventsEntry[]): Promise<PutEventsResult> {
      const size = awsSize(entries);
      sizes.push(size);
      if (size > AWS_LIMIT) {
        throw new Error('ValidationException: Total size of the entries in the request is over the limit.');
      }
      calls.push(entries.map((entry) => ({ ...entry })));
      return { FailedEntryCount: 0, Entries: entries.map(() => ({ EventId: randomUUID() })) };
    },
  };
}

function recordingLog(): EventLog & { messages: string[] } {
  const messages: string[] = [];
  return {
    messages,
    info(_fields: object, message: string) {
      messages.push(message);
    },
    error(_fields: object, message: string) {
      messages.push(message);
    },
  };
}

const noSleep = async () => {};

function paddedEvent(pad: string, id: string = randomUUID()): ApiEvent {
  return {
    id,
    type: 'product.deleted',
    occurredAt: new Date().toISOString(),
    data: { id: randomUUID(), pad },
  } as unknown as ApiEvent;
}

const entryOf = (event: ApiEvent): PutEventsEntry => ({
  Source: 'core-api',
  DetailType: event.type,
  Detail: JSON.stringify(event),
  EventBusName: busName,
});

const detailIds = (call: PutEventsEntry[]) => call.map((entry) => (JSON.parse(entry.Detail) as ApiEvent).id);

describe('req-1102-core-api-outbox-size: the outbox splits each batch by count and by AWS bytes', () => {
  it('AC-1: ten large orders sent at once all publish, in write order, under the size limit', async () => {
    const apiKey = randomUUID();
    const headers = { 'x-api-key': apiKey };
    const client = sizeCheckingClient();
    const log = recordingLog();
    const outbox = createOutbox({ client, busName, log, sleep: noSleep });
    const written: string[] = [];
    const events = {
      ...outbox,
      enqueue(event: ApiEvent) {
        if (event.type === 'order.created') written.push(event.id);
        outbox.enqueue(event);
      },
    };
    const app = await buildApp({ apiKeys: [apiKey], events });
    try {
      const customer = await app.inject({
        method: 'POST',
        url: '/api/v1/customers',
        headers,
        payload: { partnerId: 'app_2test', name: 'Ada', email: `ada-${randomUUID()}@example.com` },
      });
      expect(customer.statusCode).toBe(201);
      const productIds: string[] = [];
      for (let index = 0; index < 100; index += 1) {
        const product = await app.inject({
          method: 'POST',
          url: '/api/v1/products',
          headers,
          payload: { name: `${index}`.padStart(200, 'n'), price: { amount: 100, currency: 'GBP' } },
        });
        expect(product.statusCode).toBe(201);
        productIds.push(product.json().id);
      }
      await outbox.flush();

      const lines = productIds.map((productId) => ({ productId, quantity: 1 }));
      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          app.inject({
            method: 'POST',
            url: '/api/v1/orders',
            headers,
            payload: { customerId: customer.json().id, lines },
          }),
        ),
      );
      expect(responses.map((response) => response.statusCode)).toEqual(Array(10).fill(201));
      await outbox.flush();

      const published = client.calls
        .flat()
        .filter((entry) => entry.DetailType === 'order.created')
        .map((entry) => (JSON.parse(entry.Detail) as ApiEvent).id);
      expect(published).toHaveLength(10);
      expect(published).toEqual(written);
      expect(Math.max(...client.sizes)).toBeLessThanOrEqual(AWS_LIMIT);
      expect(log.messages.filter((message) => message.includes('event dropped'))).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it('AC-2: 5 events of 100 KB then 23 small events go out as 2, 2, 10, 10, and 4 entries', async () => {
    const client = sizeCheckingClient();
    const outbox = createOutbox({ client, busName, log: recordingLog(), sleep: noSleep });
    const large = Array.from({ length: 5 }, () => paddedEvent('x'.repeat(100 * 1024)));
    const small = Array.from({ length: 23 }, () => paddedEvent(''));
    for (const event of [...large, ...small]) outbox.enqueue(event);
    await outbox.flush();

    expect(client.calls.map((call) => call.length)).toEqual([2, 2, 10, 10, 4]);
    expect(client.calls.flatMap(detailIds)).toEqual([...large, ...small].map((event) => event.id));
    expect(detailIds(client.calls[2]!)).toEqual([large[4]!, ...small.slice(0, 9)].map((event) => event.id));
    await outbox.close();
  });

  it('AC-3: the size rule counts UTF-8 bytes, and the limit is inclusive', async () => {
    expect(MAX_REQUEST_BYTES).toBe(AWS_LIMIT);
    const accented = paddedEvent('café é');
    const entry = { ...entryOf(accented), TraceHeader: 'Root=1-00000000-000000000000000000000000' };
    expect(entrySize(entry)).toBe(
      Buffer.byteLength('core-api') + Buffer.byteLength('product.deleted') + Buffer.byteLength(entry.Detail) + 14,
    );
    expect(entrySize(entry)).toBe(awsSize([entry]));
    expect(Buffer.byteLength(entry.Detail)).toBeGreaterThan(entry.Detail.length);

    // Two events whose entries count exactly 262,144 bytes go in one call.
    const first = paddedEvent('y'.repeat(100_000));
    const probe = paddedEvent('');
    const padLength = AWS_LIMIT - entrySize(entryOf(first)) - entrySize(entryOf(probe));
    const fitting = paddedEvent('z'.repeat(padLength), probe.id);
    expect(awsSize([entryOf(first), entryOf(fitting)])).toBe(AWS_LIMIT);

    const exact = sizeCheckingClient();
    const exactOutbox = createOutbox({ client: exact, busName, log: recordingLog(), sleep: noSleep });
    exactOutbox.enqueue(first);
    exactOutbox.enqueue(fitting);
    await exactOutbox.flush();
    expect(exact.calls.map((call) => call.length)).toEqual([2]);
    await exactOutbox.close();

    // One more byte splits the batch.
    const over = paddedEvent('z'.repeat(padLength + 1));
    const split = sizeCheckingClient();
    const splitOutbox = createOutbox({ client: split, busName, log: recordingLog(), sleep: noSleep });
    splitOutbox.enqueue(first);
    splitOutbox.enqueue(over);
    await splitOutbox.flush();
    expect(split.calls.map((call) => call.length)).toEqual([1, 1]);
    expect(split.calls.flatMap(detailIds)).toEqual([first.id, over.id]);
    await splitOutbox.close();
  });
});
