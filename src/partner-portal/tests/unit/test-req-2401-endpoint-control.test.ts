import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';
import { createPartner, lineStream, OPERATOR_TOKEN, send, type LogLine } from './portal-support.js';

const URL_A = 'https://a.example.com/hooks';
const URL_B = 'https://b.example.com/hooks';
const OLD_SECRET = 'old-secret-1';
const NEW_SECRET = 'new-secret-2';

interface View {
  id: string;
  url: string;
  disabled: boolean;
}

describe('req-2401, req-2402, req-2403: a partner controls its endpoint', () => {
  let app: FastifyInstance;
  let svix: FakeSvix;
  let lines: LogLine[];
  let partner: { id: string; token: string };
  /** The address that DNS gives for each host. */
  let address: string;
  const start = () =>
    buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      resolveHost: async () => [address],
      logStream: lineStream(lines),
      limits: { requests: 1000 },
    });
  const register = async (auth: object = { type: 'none' }) =>
    (await send(app, 'POST', '/v1/endpoints', partner.token, { url: URL_A, description: 'First', eventTypes: ['order.created'], auth })).json<View>().id;
  const patch = (id: string, body?: object, token = partner.token) => send(app, 'PATCH', `/v1/endpoints/${id}`, token, body);
  const post = (path: string, token = partner.token) => send(app, 'POST', `/v1/endpoints/${path}`, token);
  const read = async (id: string) => (await send(app, 'GET', `/v1/endpoints/${id}`, partner.token)).json<View>();

  beforeEach(async () => {
    svix = createFakeSvix();
    lines = [];
    address = '93.184.216.34';
    app = start();
    partner = await createPartner(app);
  });
  afterEach(() => app.close());

  it.each([
    ['the URL', { url: URL_B }, { url: URL_B }],
    ['the description', { description: 'Second' }, { description: 'Second' }],
    ['no description', { description: '' }, { description: '' }],
    ['the event types', { eventTypes: ['product.created', 'product.deleted'] }, { eventTypes: ['product.created', 'product.deleted'] }],
    ['every event type', { eventTypes: null }, { eventTypes: [] }],
    ['the auth', { auth: { type: 'bearer', token: NEW_SECRET } }, { auth: { type: 'bearer' } }],
  ])('REQ-2401 AC-1: a change of %s keeps the rest', async (_label, body, expected) => {
    const id = await register();
    const before = await read(id);
    const reply = await patch(id, body);
    expect([reply.statusCode, reply.json()]).toEqual([200, { ...before, ...expected }]);
    expect(await read(id)).toEqual({ ...before, ...expected });
  });

  it('REQ-2401 AC-1: a disabled endpoint takes a change and stays off', async () => {
    const id = await register();
    await svix.setEndpointDisabled(partner.id, id, true);
    expect((await patch(id, { url: URL_B })).json()).toMatchObject({ url: URL_B, disabled: true });
  });

  it.each([
    ['no body', undefined, 'body'],
    ['no field', {}, 'body'],
    ['an unknown field', { url: URL_B, disabled: true }, 'disabled'],
    ['http', { url: 'http://b.example.com/' }, 'url'],
    ['a loopback host', { url: 'https://127.0.0.1/' }, 'url'],
    ['no URL', { url: null }, 'url'],
    ['no event type', { eventTypes: [] }, 'eventTypes'],
    ['an unknown event type', { eventTypes: ['order.lost'] }, 'eventTypes.0'],
    ['a control character', { description: 'a\u0000b' }, 'description'],
    ['no description text', { description: null }, 'description'],
    ['a broken auth', { auth: { type: 'bearer' } }, 'auth.token'],
    ['no auth object', { auth: null }, 'auth'],
  ])('REQ-2401 AC-2: %s gets 400, and Svix keeps the endpoint', async (_label, body, field) => {
    const id = await register();
    const before = await read(id);
    const reply = await patch(id, body);
    expect([reply.statusCode, reply.json()]).toMatchObject([400, { error: { code: 'VALIDATION_ERROR', details: [{ field }] } }]);
    expect([await read(id), svix.changes()]).toEqual([before, []]);
  });

  it('REQ-2401 AC-2: a new host with a private address gets 400, and the stored URL needs no lookup', async () => {
    const id = await register();
    address = '10.0.0.1';
    expect((await patch(id, { url: URL_B })).json()).toMatchObject({ error: { details: [{ field: 'url' }] } });
    expect((await patch(id, { url: URL_A, description: 'Second' })).statusCode).toBe(200);
  });

  it('REQ-2401 AC-3: a new URL needs the auth again, and the stored header never moves', async () => {
    const id = await register({ type: 'bearer', token: OLD_SECRET });
    const refused = await patch(id, { url: URL_B });
    expect([refused.statusCode, refused.json()]).toMatchObject([400, { error: { details: [{ field: 'auth' }] } }]);
    expect((await read(id)).url).toBe(URL_A);
    expect((await patch(id, { url: `${URL_A}/other` })).statusCode).toBe(400);
    expect((await patch(id, { url: URL_A, eventTypes: null })).statusCode).toBe(200);

    const before = svix.changes().length;
    const moved = await patch(id, { url: URL_B, auth: { type: 'apiKey', key: NEW_SECRET } });
    expect(moved.json()).toMatchObject({ url: URL_B, auth: { type: 'apiKey', headerName: 'X-API-Key' } });
    expect(svix.changes().slice(before).map((change) => change.split(' ')[0])).toEqual(['headers', 'update']);
    expect(svix.headersOf(partner.id, id)).toEqual({ 'X-API-Key': NEW_SECRET });
    expect(moved.body).not.toContain(NEW_SECRET);
  });

  it('REQ-2401 AC-3: a stored header counts even when the metadata says no auth', async () => {
    const id = await register();
    await svix.setEndpointHeaders(partner.id, id, { Authorization: `Bearer ${OLD_SECRET}` });
    expect((await patch(id, { url: URL_B })).json()).toMatchObject({ error: { details: [{ field: 'auth' }] } });
  });

  it('REQ-2401 AC-3: an auth option counts before its header is there, as during a registration', async () => {
    const id = await register({ type: 'bearer', token: OLD_SECRET });
    await svix.setEndpointHeaders(partner.id, id, {});
    expect((await patch(id, { url: URL_B })).json()).toMatchObject({ error: { details: [{ field: 'auth' }] } });
  });

  it('REQ-2401 AC-3: a move to no auth clears the stored header first', async () => {
    const id = await register({ type: 'bearer', token: OLD_SECRET });
    expect((await patch(id, { url: URL_B, auth: { type: 'none' } })).json()).toMatchObject({ url: URL_B, auth: { type: 'none' } });
    expect(svix.headersOf(partner.id, id)).toEqual({});
  });

  it('REQ-2401 AC-3: a failed header write leaves the URL, and the same change works again after a failed update', async () => {
    const id = await register({ type: 'bearer', token: OLD_SECRET });
    const move = { url: URL_B, auth: { type: 'bearer', token: NEW_SECRET } };
    svix.failNextHeaderWrite();
    expect((await patch(id, move)).statusCode).toBe(502);
    expect(await read(id)).toMatchObject({ url: URL_A });
    expect(svix.headersOf(partner.id, id)).toEqual({ Authorization: `Bearer ${OLD_SECRET}` });

    svix.failNextDelivery(500, 'updateEndpoint');
    const failed = await patch(id, move);
    expect([failed.statusCode, failed.body.includes(SVIX_FAULT_SENTINEL)]).toEqual([502, false]);
    expect((await read(id)).url).toBe(URL_A);
    expect((await patch(id, move)).json()).toMatchObject({ url: URL_B, auth: { type: 'bearer' } });
  });

  it('REQ-2401 AC-3: a change waits for an open registration, so its secret never goes to another URL', async () => {
    const release = svix.holdHeaderWrites();
    const registering = register({ type: 'bearer', token: OLD_SECRET });
    await expect.poll(() => svix.endpointIds(partner.id)).toHaveLength(1);
    const [id = ''] = svix.endpointIds(partner.id);
    const describing = patch(id, { description: 'Second' });
    const moving = patch(id, { url: URL_B, auth: { type: 'bearer', token: NEW_SECRET } });
    const turningOn = post(`${id}/enable`);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await svix.getEndpoint(partner.id, id)).toMatchObject({ url: URL_A, description: 'First', disabled: true });
    release();
    await Promise.all([registering, describing, moving, turningOn]);
    expect(await read(id)).toMatchObject({ url: URL_B, disabled: false });
    expect(svix.headersOf(partner.id, id)).toEqual({ Authorization: `Bearer ${NEW_SECRET}` });
  });

  it('REQ-2401 AC-3: two changes run in turn, and a failed one does not block the next', async () => {
    const id = await register();
    const release = svix.holdHeaderWrites();
    const first = patch(id, { url: URL_B, auth: { type: 'bearer', token: OLD_SECRET } });
    const second = send(app, 'PUT', `/v1/endpoints/${id}/auth`, partner.token, { type: 'bearer', token: NEW_SECRET });
    const third = patch(id, { url: URL_A });
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    expect((await Promise.all([first, second, third])).map((reply) => reply.statusCode)).toEqual([200, 200, 400]);
    expect(svix.headersOf(partner.id, id)).toEqual({ Authorization: `Bearer ${NEW_SECRET}` });
    expect((await patch(id, { description: 'Second' })).statusCode).toBe(200);
  });

  it('REQ-2401 AC-2: a call of another partner shares no wait with the change of an endpoint', async () => {
    const id = await register();
    const other = await createPartner(app);
    const release = svix.holdHeaderWrites();
    const changing = patch(id, { auth: { type: 'bearer', token: NEW_SECRET } });
    // The first change must hold the lock before the other call starts.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const refused = patch(id, { description: 'Second' }, other.token);
    const first = await Promise.race([refused, new Promise((resolve) => setTimeout(resolve, 500))]);
    release();
    expect(first).toMatchObject({ statusCode: 404 });
    expect((await changing).statusCode).toBe(200);
  });

  it('REQ-2401 AC-3: a URL that stays the same is not written, so it can not undo another change', async () => {
    const id = await register();
    await patch(id, { url: URL_A, description: 'Second' });
    expect(svix.changes()).toEqual(['update {"description":"Second"}']);
  });

  it('REQ-2402 AC-1: a rotation gives a new secret, and the next read gives the same one', async () => {
    const id = await register();
    const secret = async () => (await send(app, 'GET', `/v1/endpoints/${id}/secret`, partner.token)).json<{ key: string }>();
    const before = await secret();
    const reply = await post(`${id}/secret/rotate`);
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toBe('no-store');
    expect(reply.json()).toEqual(await secret());
    expect(reply.json()).not.toEqual(before);
    expect(JSON.stringify(lines)).not.toContain(reply.json<{ key: string }>().key);
  });

  it('REQ-2402 AC-2: the eleventh rotation gets 409, and a Svix fault gets 502', async () => {
    const id = await register();
    svix.failNextDelivery(500, 'rotateEndpointSecret');
    expect((await post(`${id}/secret/rotate`)).statusCode).toBe(502);
    for (let count = 0; count < 10; count += 1) expect((await post(`${id}/secret/rotate`)).statusCode).toBe(200);
    const last = await svix.getEndpointSecret(partner.id, id);
    const refused = await post(`${id}/secret/rotate`);
    expect(await svix.getEndpointSecret(partner.id, id)).toBe(last);
    expect([refused.statusCode, refused.json()]).toMatchObject([409, { error: { code: 'CONFLICT' } }]);
  });

  it.each([[{ type: 'none' }], [{ type: 'bearer', token: OLD_SECRET }], [{ type: 'apiKey', headerName: 'X-Key', key: OLD_SECRET }], [{ type: 'basic', username: 'acme', password: OLD_SECRET }]])(
    'REQ-2403 AC-1: a disabled endpoint with auth %o goes on, and a second call changes nothing',
    async (auth) => {
      const id = await register(auth);
      await svix.setEndpointDisabled(partner.id, id, true);
      const reply = await post(`${id}/enable`);
      expect([reply.statusCode, reply.json()]).toEqual([200, { ...(await read(id)), disabled: false }]);
      const changes = svix.changes().length;
      expect((await post(`${id}/enable`)).statusCode).toBe(200);
      expect(svix.changes()).toHaveLength(changes);
    },
  );

  it('REQ-2403 AC-2: an endpoint with no stored header gets 409 until the partner sets its auth', async () => {
    const id = await register({ type: 'bearer', token: OLD_SECRET });
    await svix.setEndpointHeaders(partner.id, id, {});
    await svix.setEndpointDisabled(partner.id, id, true);
    const refused = await post(`${id}/enable`);
    expect([refused.statusCode, refused.json()]).toMatchObject([409, { error: { code: 'CONFLICT' } }]);
    expect(refused.body).toContain('auth');
    expect((await read(id)).disabled).toBe(true);
    await patch(id, { auth: { type: 'bearer', token: NEW_SECRET } });
    expect((await post(`${id}/enable`)).json()).toMatchObject({ disabled: false });
  });

  it('REQ-2403 AC-2: a stored URL that breaks the host rules gets 409', async () => {
    const id = await register();
    await svix.setEndpointDisabled(partner.id, id, true);
    address = '10.0.0.1';
    expect((await post(`${id}/enable`)).statusCode).toBe(409);
    address = '93.184.216.34';
    await svix.updateEndpoint(partner.id, id, { url: 'http://b.example.com/' });
    const refused = await post(`${id}/enable`);
    expect([refused.statusCode, refused.body.includes('URL')]).toEqual([409, true]);
    expect((await read(id)).disabled).toBe(true);
  });

  it('REQ-2401 AC-2, REQ-2402 AC-2, REQ-2403 AC-3: another partner gets 404 and changes nothing', async () => {
    const id = await register();
    await svix.setEndpointDisabled(partner.id, id, true);
    const before = await svix.getEndpointSecret(partner.id, id);
    const other = (await createPartner(app)).token;
    const replies = [await patch(id, { url: URL_B, auth: { type: 'none' } }, other), await post(`${id}/enable`, other), await post(`${id}/secret/rotate`, other)];
    expect(replies.map((reply) => reply.statusCode)).toEqual([404, 404, 404]);
    expect(await read(id)).toMatchObject({ url: URL_A, disabled: true });
    expect([await svix.getEndpointSecret(partner.id, id), svix.changes()]).toEqual([before, []]);
  });

  it('REQ-2402 AC-2: each route needs a token and a well-formed id', async () => {
    const id = await register();
    for (const reply of [await patch(id, { url: URL_B }, 'x'), await post(`${id}/enable`, 'x'), await post(`${id}/secret/rotate`, 'x')]) {
      expect(reply.statusCode).toBe(401);
    }
    for (const reply of [await patch('other', { url: URL_B }), await post('other/enable'), await post('other/secret/rotate')]) {
      expect(reply.json()).toMatchObject({ error: { details: [{ field: 'endpointId' }] } });
    }
  });
});
