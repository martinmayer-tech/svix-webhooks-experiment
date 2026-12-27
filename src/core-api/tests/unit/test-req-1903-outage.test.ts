// REQ-1903: a bus outage of any length loses no event below the outbox limit (ADR-0048).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { PutEventsClient } from '../../src/events/client.js';
import { openOutboxFile } from '../../src/events/outbox-file.js';
import { createOutbox } from '../../src/events/outbox.js';
import { deletedEvent, fakeBus, outboxPath, recordingLog } from './outbox-support.js';

describe('test-req-1903-outage', () => {
  it('AC-1: 20 failed calls lose no event, and the wait doubles to 30 s at most', async () => {
    const bus = fakeBus(false);
    const waits: number[] = [];
    const log = recordingLog();
    const outbox = createOutbox({
      client: bus.client,
      busName: 'bus',
      log,
      sleep: async (ms) => {
        waits.push(ms);
        if (waits.length === 20) bus.state.up = true;
      },
    });
    const events = Array.from({ length: 12 }, () => deletedEvent());
    for (const event of events) outbox.enqueue(event);
    await outbox.flush();

    expect(bus.ids()).toEqual(events.map((event) => event.id));
    expect(waits.slice(0, 9)).toEqual([200, 400, 800, 1600, 3200, 6400, 12_800, 25_600, 30_000]);
    expect(Math.max(...waits)).toBe(30_000);
    const failures = log.lines.filter((line) => line.message === 'event bus call failed, events wait');
    expect(failures).toHaveLength(20);
    expect(failures[0]).toEqual({ level: 'error', fields: { reason: 'Error', waiting: 12 }, message: 'event bus call failed, events wait' });
    await outbox.close();
  });

  it('AC-2: an entry that the bus refuses drops after 5 calls, and failed calls between them do not count', async () => {
    const path = outboxPath();
    const log = recordingLog();
    const file = await openOutboxFile(path, log);
    const [bad, good] = [deletedEvent(), deletedEvent()];
    let call = 0;
    let refused = 0;
    const accepted: string[] = [];
    const client: PutEventsClient = {
      async putEvents(entries) {
        call += 1;
        if (call % 2 === 0) throw new Error('connection reset');
        return {
          Entries: entries.map((entry) => {
            if (entry.Detail.includes(bad.id)) {
              refused += 1;
              return { ErrorCode: 'MalformedDetail' };
            }
            accepted.push(entry.Detail);
            return { EventId: 'x' };
          }),
        };
      },
    };
    const outbox = createOutbox({ client, busName: 'bus', log, file, sleep: async () => undefined });
    outbox.enqueue(bad);
    outbox.enqueue(good);
    await outbox.flush();

    expect(refused).toBe(5);
    expect(accepted).toHaveLength(1);
    expect(log.lines.filter((line) => line.message === 'event dropped after 5 tries')).toHaveLength(1);
    expect(readFileSync(path, 'utf8')).toBe('');
    await outbox.close();
  });

  it('AC-3: a stop during an outage keeps the events for the next start, and tries the bus once more', async () => {
    const path = outboxPath();
    const log = recordingLog();
    const bus = fakeBus(false);
    // The real sleep of 60 s would outlast the stop.
    const outbox = createOutbox({ client: bus.client, busName: 'bus', log, file: await openOutboxFile(path, log), baseDelayMs: 60_000, closeTimeoutMs: 200 });
    const events = Array.from({ length: 12 }, () => deletedEvent());
    for (const event of events) outbox.enqueue(event);
    await vi.waitFor(() => expect(bus.state.calls).toBe(1));
    await outbox.close();

    expect(bus.state.calls).toBe(2);
    expect(log.lines.at(-1)).toEqual({ level: 'info', fields: { kept: 12 }, message: 'event outbox closed, events kept in the file' });
    const next = await openOutboxFile(path, recordingLog());
    expect(next.kept.map(({ event }) => event)).toEqual(events);
    await next.close();
  });

  it('AC-1: an AWS fault on each entry, or an answer with no results, counts as an outage', async () => {
    for (const code of ['InternalFailure', 'InternalException', 'ThrottlingException', undefined]) {
      let calls = 0;
      const client: PutEventsClient = {
        async putEvents(entries) {
          calls += 1;
          if (calls > 8) return { Entries: entries.map(() => ({ EventId: 'x' })) };
          return code === undefined ? {} : { Entries: entries.map(() => ({ ErrorCode: code })) };
        },
      };
      const waits: number[] = [];
      const log = recordingLog();
      const outbox = createOutbox({ client, busName: 'bus', log, sleep: async (ms) => void waits.push(ms) });
      outbox.enqueue(deletedEvent());
      outbox.enqueue(deletedEvent());
      await outbox.flush();
      expect(waits, code).toEqual([200, 400, 800, 1600, 3200, 6400, 12_800, 25_600]);
      expect(log.lines.filter((line) => line.message.startsWith('event dropped'))).toEqual([]);
      await outbox.close();
    }
  });

  it('AC-2: an entry that fails its whole call goes alone, and drops after 5 calls', async () => {
    const [good, bad, last] = [deletedEvent(), deletedEvent(), deletedEvent()];
    const batches: number[] = [];
    const accepted: string[] = [];
    const client: PutEventsClient = {
      async putEvents(entries) {
        batches.push(entries.length);
        if (entries.some((entry) => entry.Detail.includes(bad.id))) {
          throw Object.assign(new Error('entry too large'), { name: 'ValidationException' });
        }
        accepted.push(...entries.map((entry) => (JSON.parse(entry.Detail) as { id: string }).id));
        return { Entries: entries.map(() => ({ EventId: 'x' })) };
      },
    };
    const log = recordingLog();
    const outbox = createOutbox({ client, busName: 'bus', log, sleep: async () => undefined });
    for (const event of [good, bad, last]) outbox.enqueue(event);
    await outbox.flush();
    expect(accepted).toEqual([good.id, last.id]);
    expect(batches).toEqual([3, 1, 1, 1, 1, 1, 1, 1]);
    expect(log.lines.filter((line) => line.message === 'event dropped after 5 tries')).toEqual([
      { level: 'error', fields: { eventId: bad.id, eventType: bad.type }, message: 'event dropped after 5 tries' },
    ]);
    await outbox.close();
  });
});
