// REGRESSION-CANDIDATE: covers outbox batching, retry backoff, and log privacy, tagged for human review
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { PutEventsClient, PutEventsEntry, PutEventsResult } from '../../src/events/client.js';
import { createOutbox, type EventLog } from '../../src/events/outbox.js';

const busName = 'core-api-test-bus';
const runFile = promisify(execFile);
const outboxUrl = new URL('../../src/events/outbox.ts', import.meta.url).href;

type Respond = (entries: PutEventsEntry[], call: number) => PutEventsResult;

/** A fake EventBridge client that records each call and answers through `respond`. */
function fakeClient(respond: Respond): PutEventsClient & { calls: PutEventsEntry[][] } {
  const calls: PutEventsEntry[][] = [];
  return {
    calls,
    async putEvents(entries: PutEventsEntry[]) {
      calls.push(entries.map((entry) => ({ ...entry })));
      return respond(entries, calls.length - 1);
    },
  };
}

function accepted(entries: PutEventsEntry[]): PutEventsResult {
  return { FailedEntryCount: 0, Entries: entries.map(() => ({ EventId: randomUUID() })) };
}

/** A sleep that resolves at once and records each wait in ms. */
function recordingSleep(): ((ms: number) => Promise<void>) & { waits: number[] } {
  const waits: number[] = [];
  const sleep = async (ms: number) => {
    waits.push(ms);
  };
  return Object.assign(sleep, { waits });
}

interface LogCall {
  level: 'info' | 'error';
  fields: object;
  message: string;
}

function recordingLog(): EventLog & { calls: LogCall[] } {
  const calls: LogCall[] = [];
  return {
    calls,
    info(fields: object, message: string) {
      calls.push({ level: 'info', fields, message });
    },
    error(fields: object, message: string) {
      calls.push({ level: 'error', fields, message });
    },
  };
}

const deletedTypes = ['product.deleted', 'category.deleted', 'customer.deleted'] as const;

function deletedEvent(index: number): ApiEvent {
  const type = deletedTypes[index % deletedTypes.length]!;
  const fields = { id: randomUUID(), occurredAt: new Date().toISOString(), data: { id: randomUUID() } };
  return type === 'customer.deleted' ? { ...fields, type, partnerId: 'app_2test' } : { ...fields, type };
}

describe('req-003-eventbridge-publisher: the outbox drains to EventBridge in batches of 10 with retry and backoff', () => {
  it('AC-1: 23 queued events go out in 3 calls of 10, 10, and 3 entries, in write order', async () => {
    const client = fakeClient(accepted);
    const sleep = recordingSleep();
    const log = recordingLog();
    const outbox = createOutbox({ client, busName, log, sleep });

    const events = Array.from({ length: 23 }, (_, index) => deletedEvent(index));
    for (const event of events) {
      outbox.enqueue(event);
    }
    await outbox.flush();

    expect(client.calls.map((call) => call.length)).toEqual([10, 10, 3]);
    const entries = client.calls.flat();
    entries.forEach((entry, index) => {
      const event = events[index]!;
      expect(entry.Source).toBe('core-api');
      expect(entry.DetailType).toBe(event.type);
      expect(entry.EventBusName).toBe(busName);
      expect(JSON.parse(entry.Detail)).toEqual(event);
    });
    expect(sleep.waits).toEqual([]);
    await outbox.close();
  });

  it('AC-2: a thrown call and a failed entry each retry after 200 ms, and 5 refusals log and drop the event', async () => {
    // A thrown call, then one failed entry, then success.
    const delivered: string[] = [];
    const flaky = fakeClient((entries, call) => {
      if (call === 0) {
        throw new Error('connection reset');
      }
      const result: PutEventsResult = { FailedEntryCount: 0, Entries: [] };
      entries.forEach((entry, index) => {
        if (call === 1 && index === 1) {
          result.FailedEntryCount = 1;
          result.Entries!.push({ ErrorCode: 'MalformedDetail', ErrorMessage: 'try again' });
        } else {
          delivered.push((JSON.parse(entry.Detail) as ApiEvent).id);
          result.Entries!.push({ EventId: randomUUID() });
        }
      });
      return result;
    });
    const flakySleep = recordingSleep();
    const flakyOutbox = createOutbox({ client: flaky, busName, log: recordingLog(), sleep: flakySleep });
    const pair = [deletedEvent(0), deletedEvent(1)];
    for (const event of pair) {
      flakyOutbox.enqueue(event);
    }
    await flakyOutbox.flush();

    expect(flaky.calls.map((call) => call.length)).toEqual([2, 2, 1]);
    expect(JSON.parse(flaky.calls[2]![0]!.Detail)).toEqual(pair[1]);
    expect(flakySleep.waits).toEqual([200, 200]);
    expect(delivered).toEqual(pair.map((event) => event.id));
    expect(flakyOutbox.size()).toBe(0);
    await flakyOutbox.close();

    // A bus that always refuses the entry.
    const broken = fakeClient(() => ({ FailedEntryCount: 1, Entries: [{ ErrorCode: 'MalformedDetail' }] }));
    const brokenSleep = recordingSleep();
    const brokenLog = recordingLog();
    const brokenOutbox = createOutbox({ client: broken, busName, log: brokenLog, sleep: brokenSleep });
    const lost = deletedEvent(0);
    brokenOutbox.enqueue(lost);
    await brokenOutbox.flush();

    expect(broken.calls).toHaveLength(5);
    expect(brokenSleep.waits).toEqual([200, 400, 800, 1600]);
    const errors = brokenLog.calls.filter((call) => call.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]!.fields).toMatchObject({ eventId: lost.id, eventType: lost.type });
    expect(brokenOutbox.size()).toBe(0);
    await brokenOutbox.close();
  });

  it('AC-3: a customer.created event failed 5 times leaves no email or name in any log line', async () => {
    const email = `private-${randomUUID()}@example.com`;
    const name = `Private Person ${randomUUID()}`;
    const now = new Date().toISOString();
    const event: ApiEvent = {
      id: randomUUID(),
      type: 'customer.created',
      occurredAt: now,
      partnerId: 'app_2test',
      data: { id: randomUUID(), partnerId: 'app_2test', name, email, createdAt: now, updatedAt: now },
    };
    const client = fakeClient((entries) => ({
      FailedEntryCount: entries.length,
      Entries: entries.map(() => ({ ErrorCode: 'MalformedDetail', ErrorMessage: 'try again' })),
    }));
    const log = recordingLog();
    const outbox = createOutbox({ client, busName, log, sleep: recordingSleep() });

    outbox.enqueue(event);
    await outbox.flush();

    expect(client.calls).toHaveLength(5);
    // Guard against a check that passes because nothing logged.
    expect(log.calls.filter((call) => call.level === 'error')).toHaveLength(1);
    for (const call of log.calls) {
      const line = JSON.stringify(call);
      expect(line).not.toContain(email);
      expect(line).not.toContain(name);
    }
    await outbox.close();
  });

  it('REQ-003 close behaviour: during an outage, close() holds the process until it logs the events left', async () => {
    // A child process, because only a real event loop shows whether a timer keeps Node alive.
    const script = `
      const { createOutbox } = await import(${JSON.stringify(outboxUrl)});
      const line = (level) => (fields, message) => console.log(JSON.stringify({ level, ...fields, message }));
      const outbox = createOutbox({
        client: { async putEvents() { throw new Error('service unavailable'); } },
        busName: ${JSON.stringify(busName)},
        log: { info: line('info'), error: line('error') },
        closeTimeoutMs: 300,
      });
      outbox.enqueue(${JSON.stringify(deletedEvent(0))});
      setTimeout(() => {
        void outbox.close().then(() => console.log(JSON.stringify({ message: 'close finished' })));
      }, 100);
    `;
    const { stdout } = await runFile(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
    });

    const lines = stdout
      .trim()
      .split('\n')
      .map((text) => JSON.parse(text) as { level?: string; dropped?: number; message: string });
    expect(lines.at(-1)?.message).toBe('close finished');
    expect(lines).toContainEqual({ level: 'error', dropped: 1, message: 'event outbox closed with events left' });
  }, 15_000);
});
