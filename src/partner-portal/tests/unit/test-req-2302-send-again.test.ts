import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';
import { createPartner, OPERATOR_TOKEN, send } from './portal-support.js';

const DAY_MS = 86_400_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

describe('req-2302, req-2303, req-2304: a partner sends events again', () => {
  let app: FastifyInstance;
  let svix: FakeSvix;
  let partner: { id: string; token: string };
  let endpointId: string;
  let now = 0;
  const register = async (eventTypes?: string[]) => {
    const body = { url: 'http://127.0.0.1/a', auth: { type: 'none' }, ...(eventTypes ? { eventTypes } : {}) };
    return (await send(app, 'POST', '/v1/endpoints', partner.token, body)).json<{ id: string }>().id;
  };
  const post = (path: string, body?: object, id = endpointId) => send(app, 'POST', `/v1/endpoints/${id}/${path}`, partner.token, body);

  beforeEach(async () => {
    now = 0;
    svix = createFakeSvix();
    const limits = { requests: 1000, now: () => now };
    app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: true, allowPrivateHosts: true, logStream: quietLogStream(), limits });
    partner = await createPartner(app);
    endpointId = await register();
  });
  afterEach(() => app.close());

  it('REQ-2302 AC-1: a retry sends one message to one endpoint', async () => {
    const messageId = svix.addAttempt(partner.id, endpointId, { status: 2 });
    const reply = await post(`messages/${messageId}/retry`);
    expect([reply.statusCode, reply.json()]).toEqual([202, { messageId }]);
    expect(svix.sends()).toEqual([`resend ${partner.id} ${messageId} ${endpointId}`]);
  });

  it('REQ-2302 AC-2: an unknown message gets 404, and a bad id gets 400', async () => {
    expect((await post(`messages/msg_${'a'.repeat(27)}/retry`)).statusCode).toBe(404);
    for (const id of ['other', 'msg_', 'msg_a%2F..%2Fb', 'msg_a-b', `msg_${'a'.repeat(65)}`, 'xmsg_a']) {
      const bad = await post(`messages/${id}/retry`);
      expect(bad.json(), id).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field: 'messageId' }] } });
    }
    expect(svix.sends()).toEqual([]);
  });

  it('REQ-2302 AC-2: a disabled endpoint gets 409 on each send, and Svix sends nothing', async () => {
    const messageId = svix.addAttempt(partner.id, endpointId, { status: 2 });
    await svix.setEndpointDisabled(partner.id, endpointId, true);
    const replies = [
      await post(`messages/${messageId}/retry`),
      await post('replay', { since: ago(1000) }),
      await post('test', { eventType: 'product.created' }),
    ];
    for (const reply of replies) expect([reply.statusCode, reply.json()]).toMatchObject([409, { error: { code: 'CONFLICT' } }]);
    expect(svix.sends()).toEqual([]);
    // A refused replay does not use up the one of this minute.
    await svix.setEndpointDisabled(partner.id, endpointId, false);
    svix.addAttempt(partner.id, endpointId, { status: 0 });
    expect((await post('replay', { since: ago(1000) })).statusCode).toBe(202);
  });

  it('REQ-2303 AC-1: a replay asks Svix for the failed messages since the date', async () => {
    // The same instant one hour east of UTC.
    const early = Date.now() - DAY_MS;
    const east = new Date(early + 3_600_000).toISOString().replace('Z', '+01:00');
    const reply = await post('replay', { since: east });
    expect([reply.statusCode, reply.json()]).toEqual([202, { since: new Date(early).toISOString() }]);
    now += 60_000;
    const since = ago(14 * DAY_MS - 60_000);
    expect([(await post('replay', { since })).json()]).toEqual([{ since }]);
    expect(svix.sends().at(-1)).toBe(`recover ${partner.id} ${endpointId} ${since}`);
  });

  it.each([
    ['a future date', { since: ago(-60_000) }],
    ['a date over 14 days old', { since: ago(14 * DAY_MS + 1000) }],
    ['no time zone', { since: ago(1000).replace('Z', '') }],
    ['no real day', { since: '2026-02-30T00:00:00Z' }],
    ['a number', { since: Date.now() }],
    ['words', { since: 'yesterday' }],
    ['no date', {}],
  ])('REQ-2303 AC-2: %s gets 400 that names since', async (_label, body) => {
    const reply = await post('replay', body);
    expect([reply.statusCode, reply.json()]).toMatchObject([400, { error: { details: [{ field: 'since' }] } }]);
    expect(svix.sends()).toEqual([]);
  });

  it('REQ-2303 AC-2: a date that Svix refuses gets 400, and an extra field gets 400', async () => {
    svix.failNextDelivery(422, 'recoverFailed');
    expect((await post('replay', { since: ago(1000) })).json()).toMatchObject({ error: { details: [{ field: 'since' }] } });
    expect((await post('replay', { since: ago(1000), until: ago(0) })).json()).toMatchObject({ error: { details: [{ field: 'until' }] } });
    expect((await post('replay')).json()).toMatchObject({ error: { details: [{ field: 'body' }] } });
  });

  it.each([1, 2, 3])('REQ-2303 AC-2: a newest attempt with status %i gets 409, and a delivered one opens the replay', async (status) => {
    svix.addAttempt(partner.id, endpointId, { status: 0 });
    svix.addAttempt(partner.id, endpointId, { status });
    const refused = await post('replay', { since: ago(1000) });
    expect([refused.statusCode, refused.json()]).toMatchObject([409, { error: { code: 'CONFLICT' } }]);
    expect(refused.body).toContain('test event');
    expect(svix.sends()).toEqual([]);
    svix.addAttempt(partner.id, endpointId, { status: 0 });
    expect((await post('replay', { since: ago(1000) })).statusCode).toBe(202);
  });

  it('REQ-2303 AC-3: one partner takes five replays a minute over all its endpoints', async () => {
    const statuses: number[] = [];
    for (let count = 0; count < 6; count += 1) {
      statuses.push((await post('replay', { since: ago(1000) }, await register())).statusCode);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
    now += 60_000;
    expect((await post('replay', { since: ago(1000) })).statusCode).toBe(202);
  });

  it('REQ-2303 AC-3: one endpoint takes one replay a minute, and another endpoint its own', async () => {
    const body = { since: ago(1000) };
    expect((await post('replay', body)).statusCode).toBe(202);
    now += 30_000;
    const second = await post('replay', body);
    expect([second.statusCode, second.headers['retry-after']]).toEqual([429, '30']);
    expect((await post('replay', body, await register())).statusCode).toBe(202);
    now += 30_000;
    expect((await post('replay', body)).statusCode).toBe(202);
  });

  it('REQ-2304 AC-2: a test event goes to one endpoint, and the reply names the message', async () => {
    await register();
    const reply = await post('test', { eventType: 'order.created' });
    expect([reply.statusCode, reply.json()]).toEqual([202, { messageId: expect.stringMatching(/^msg_/) as string }]);
    expect(svix.sends()).toEqual([`example ${partner.id} ${endpointId} order.created`]);
  });

  it('REQ-2304 AC-3: a type that the endpoint does not take, or no such type, gets 400', async () => {
    const products = await register(['product.created']);
    for (const eventType of ['order.created', 'order.unknown', 7, undefined]) {
      const reply = await post('test', { eventType }, products);
      expect([reply.statusCode, reply.json()], String(eventType)).toMatchObject([400, { error: { details: [{ field: 'eventType' }] } }]);
    }
    expect((await post('test', { eventType: 'product.created' }, products)).statusCode).toBe(202);
    expect(svix.sends()).toHaveLength(1);
  });
});
