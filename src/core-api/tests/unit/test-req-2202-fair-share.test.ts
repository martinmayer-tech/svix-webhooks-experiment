// The findings of the REQ-2202 security review: one partner cannot use up what every partner shares.
import { randomUUID } from 'node:crypto';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { openOutboxFile } from '../../src/events/outbox-file.js';
import { createOutbox } from '../../src/events/outbox.js';
import { callerOf } from '../../src/keys.js';
import { deletedEvent, fakeBus, outboxPath, recordingLog } from './outbox-support.js';

const noSleep = async () => new Promise<void>((resolve) => setImmediate(resolve));
const ownedEvent = (partnerId: string): ApiEvent => ({
  id: randomUUID(),
  type: 'customer.deleted',
  partnerId,
  occurredAt: new Date().toISOString(),
  data: { id: randomUUID() },
});

describe('req-2202-fair-share: one partner cannot use up what every partner shares', () => {
  let app: FastifyInstance | undefined;
  afterEach(() => app?.close());

  it('S-001: a full outbox drops the oldest event of the owner that holds the most', async () => {
    const bus = fakeBus(true);
    const outbox = createOutbox({ client: bus.client, busName: 'bus', log: recordingLog(), capacity: 4, sleep: noSleep });
    const quiet = ownedEvent('app_quiet');
    const catalogue = deletedEvent();
    const busy = Array.from({ length: 5 }, () => ownedEvent('app_busy'));
    for (const event of [quiet, catalogue, ...busy]) outbox.enqueue(event);
    expect(outbox.size()).toBe(4);
    await outbox.flush();
    expect(bus.ids()).toEqual([quiet, catalogue, ...busy.slice(3)].map((event) => event.id));
    await outbox.close();
  });

  it('S-002: a partner at its record limit gets 409, and another partner still creates', async () => {
    const [operator, first, second] = [randomUUID(), randomUUID(), randomUUID()];
    app = await buildApp({
      apiKeys: [operator],
      partnerKeys: [{ partnerId: 'app_1', key: first }, { partnerId: 'app_2', key: second }],
      partnerRecordLimit: 2,
    });
    const post = (key: string, path: string, payload: object) =>
      app!.inject({ method: 'POST', url: `/api/v1/${path}`, headers: { 'x-api-key': key }, payload });
    const customer = (key: string, name: string) => post(key, 'customers', { name, email: `${name}@example.com` });
    const productId = (await post(operator, 'products', { name: 'Tea', price: { amount: 1, currency: 'GBP' } })).json<{ id: string }>().id;

    const created = [await customer(first, 'a'), await customer(first, 'b'), await customer(first, 'c')];
    expect(created.map((reply) => reply.statusCode)).toEqual([201, 201, 409]);
    expect(created[2]?.json()).toMatchObject({ error: { code: 'CONFLICT', message: 'The partner is at its limit of 2 customers.' } });
    expect((await customer(second, 'a')).statusCode).toBe(201);

    const { id } = created[0]!.json<{ id: string }>();
    const order = () => post(first, 'orders', { customerId: id, lines: [{ productId, quantity: 1 }] });
    expect([(await order()).statusCode, (await order()).statusCode, (await order()).statusCode]).toEqual([201, 201, 409]);

    // A delete makes room again.
    const { id: spare } = created[1]!.json<{ id: string }>();
    await app.inject({ method: 'DELETE', url: `/api/v1/customers/${spare}`, headers: { 'x-api-key': first } });
    expect((await customer(first, 'd')).statusCode).toBe(201);
  });

  it('S-005: a start names each kept event that has no partner', async () => {
    const path = outboxPath();
    const before = await openOutboxFile(path, recordingLog());
    const old = { ...ownedEvent('app_1'), partnerId: undefined } as unknown as ApiEvent;
    before.add({ event: old, trace: '' });
    before.add({ event: ownedEvent('app_1'), trace: '' });
    await before.close();
    const log = recordingLog();
    const outbox = createOutbox({ client: fakeBus(true).client, busName: 'bus', log, file: await openOutboxFile(path, log), sleep: noSleep });
    await outbox.close();
    const lines = JSON.stringify(log).match(/names no partner/g) ?? [];
    expect(lines).toHaveLength(1);
    expect(JSON.stringify(log)).toContain(old.id);
  });

  it('S-006: a request that the key check skipped has no caller', () => {
    expect(() => callerOf({} as FastifyRequest)).toThrow(/key check/);
  });
});
