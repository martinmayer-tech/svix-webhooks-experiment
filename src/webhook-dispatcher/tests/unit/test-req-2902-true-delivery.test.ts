// REQ-2902: a 409 from Svix leads to a check of the message, and a forgotten message goes out (ADR-0068).
import { describe, expect, it } from 'vitest';
import { createConsumer } from '../../src/consumer.js';
import type { Endpoint, Try } from '../../src/repair.js';
import { createSender, type SvixMessageApi } from '../../src/sender.js';
import type { EventDetail } from '../../src/types.js';

const NOW = Date.parse('2026-12-31T12:00:00.000Z');
const ago = (seconds: number) => new Date(NOW - seconds * 1000);
const EVENT: EventDetail = {
  id: '9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77',
  type: 'product.deleted',
  occurredAt: '2026-12-31T11:58:00.000Z',
  data: { id: '7e4a1c2b-9d3f-4b8e-a6c5-3f2e1d0c9b8a' },
};
const endpoint = (id: string, over: Partial<Endpoint> = {}): Endpoint => ({ id, createdAt: ago(9000), ...over });

interface Held {
  endpoints: Endpoint[];
  tries?: Record<string, Try>;
  /** The age of the stored message in seconds. */
  age?: number;
  fault?: keyof SvixMessageApi;
}

/** A Svix that holds the message already, so each create gets a 409. */
function heldBySvix({ endpoints, tries = {}, age = 120, fault }: Held) {
  const resent: string[] = [];
  const reads: string[] = [];
  const answer = async <T>(name: keyof SvixMessageApi, value: T): Promise<T> => {
    reads.push(name);
    if (fault === name) throw new Error('down');
    return value;
  };
  const api: SvixMessageApi = {
    listApplicationIds: async () => ['app_1'],
    createMessage: async () => {
      throw Object.assign(new Error('conflict'), { code: 409 });
    },
    listEndpoints: () => answer('listEndpoints', endpoints),
    listTries: () => answer('listTries', new Map(Object.entries(tries))),
    messageTime: () => answer('messageTime', ago(age)),
    resend: async (_app, _event, id) => {
      await answer('resend', undefined);
      resent.push(id);
    },
  };
  const send = async () => (await createSender(api, 4, () => NOW).sendBatch([EVENT]))[0];
  return { api, send, resent, reads };
}

describe('test-req-2902-true-delivery', () => {
  it('AC-1: a message with no try after a minute goes out to each endpoint that needs it', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1'), endpoint('ep_2'), endpoint('ep_3')], tries: { ep_2: { status: 'done' } } });
    expect(await svix.send()).toMatchObject({ outcome: 'sent', resent: 2 });
    expect(svix.resent).toEqual(['ep_1', 'ep_3']);
  });

  it.each<[string, Try, string[]]>([
    ['a next try over 5 minutes late', { status: 'failed', nextTry: ago(301) }, ['ep_1']],
    ['a next try under 5 minutes late', { status: 'failed', nextTry: ago(299) }, []],
    ['a next try to come', { status: 'failed', nextTry: ago(-300) }, []],
    ['no automatic try left', { status: 'failed' }, []],
    ['a success', { status: 'done' }, []],
    ['a try that never ended', { status: 'open' }, ['ep_1']],
    ['an open try with a next one to come', { status: 'open', nextTry: ago(-300) }, []],
  ])('AC-1 and AC-3: %s', async (_name, last, expected) => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')], tries: { ep_1: last } });
    expect((await svix.send())?.outcome).toBe('sent');
    expect(svix.resent).toEqual(expected);
  });

  it('AC-1: an event that returns for another partner goes out again once only, also when Svix is slow', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')] });
    let now = NOW;
    const sender = createSender(svix.api, 4, () => now);
    for (let round = 0; round < 19; round += 1, now += 30_000) expect((await sender.sendBatch([EVENT]))[0]?.outcome).toBe('sent');
    expect(svix.resent).toEqual(['ep_1']);
    // A replay hours later is a fresh wish of the operator.
    now += 3_600_000;
    await sender.sendBatch([EVENT]);
    expect(svix.resent).toEqual(['ep_1', 'ep_1']);
  });

  it('AC-1: a resend that Svix refused gets another chance', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')] });
    let faults = 1;
    const api: SvixMessageApi = { ...svix.api, resend: async (...call) => (faults-- > 0 ? Promise.reject(new Error('down')) : svix.api.resend(...call)) };
    const sender = createSender(api, 4, () => NOW);
    expect((await sender.sendBatch([EVENT]))[0]?.outcome).toBe('failed');
    expect((await sender.sendBatch([EVENT]))[0]?.outcome).toBe('sent');
    expect(svix.resent).toEqual(['ep_1']);
  });

  it('AC-2: a young message with no try stays on the queue, because Svix can still be at work', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')], age: 59 });
    expect((await svix.send())?.outcome).toBe('failed');
    expect(svix.resent).toEqual([]);
  });

  it('AC-4: an endpoint that did not wait for this event gets nothing', async () => {
    const svix = heldBySvix({
      endpoints: [
        endpoint('off', { disabled: true }),
        endpoint('young', { createdAt: ago(119) }),
        endpoint('other type', { eventTypes: ['order.created'] }),
        endpoint('other channel', { channels: ['blue'] }),
        endpoint('empty lists', { eventTypes: [], channels: [] }),
        endpoint('this type', { eventTypes: [EVENT.type] }),
      ],
    });
    expect((await svix.send())?.outcome).toBe('sent');
    expect(svix.resent).toEqual(['empty lists', 'this type']);
  });

  it.each<keyof SvixMessageApi>(['listEndpoints', 'listTries', 'messageTime', 'resend'])('a fault of %s keeps the event on the queue', async (fault) => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')], fault });
    expect((await svix.send())?.outcome).toBe('failed');
  });

  it('a partner with no endpoint costs one read, and the event leaves the queue', async () => {
    const svix = heldBySvix({ endpoints: [] });
    expect((await svix.send())?.outcome).toBe('sent');
    expect(svix.reads).toEqual(['listEndpoints']);
  });

  it('the normal path reads nothing', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1')] });
    const api: SvixMessageApi = { ...svix.api, createMessage: async () => 'msg_1' };
    expect((await createSender(api).sendBatch([EVENT]))[0]).toEqual({ id: EVENT.id, type: EVENT.type, outcome: 'sent' });
    expect(svix.reads).toEqual([]);
  });

  it('one line names the event and counts the messages that went out again', async () => {
    const svix = heldBySvix({ endpoints: [endpoint('ep_1'), endpoint('ep_2')] });
    const lines: [object, string][] = [];
    const removed: string[] = [];
    const log = (fields: object, message: string) => void lines.push([fields, message]);
    const body = JSON.stringify({ source: 'core-api', 'detail-type': EVENT.type, detail: EVENT });
    await createConsumer({
      queue: { receive: async () => [{ messageId: 'm', receiptHandle: 'r', body }], delete: async (handle) => void removed.push(handle) },
      sender: createSender(svix.api, 4, () => NOW),
      logger: { info: log, error: log },
      waitSeconds: 0,
    }).runOnce();
    expect(lines).toContainEqual([{ id: EVENT.id, type: EVENT.type, resent: 2 }, 'Svix shows no try in time, so the event goes out again']);
    expect(removed).toEqual(['r']);
  });
});
