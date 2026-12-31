import { randomUUID } from 'node:crypto';
import { Webhook } from 'svix';
import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  createPartner,
  disableEndpoint,
  ensureEventTypes,
  partnerHeaders,
  pollUntil,
  portalUrl,
  sendSvixMessage,
  TestReceiver,
  type Delivery,
  type Partner,
} from './support.js';

test.describe('req-2401 to req-2403: a partner controls its endpoint on real Svix', () => {
  const receiver = new TestReceiver();
  let base = '';
  let partner: Partner;
  let endpointId = '';

  const call = (request: APIRequestContext, method: 'GET' | 'POST' | 'PATCH', path = '', data?: object) =>
    request.fetch(portalUrl(`/v1/endpoints/${endpointId}${path}`), { method, headers: partnerHeaders(partner.token), ...(data ? { data } : {}) });
  const secret = async (request: APIRequestContext) => ((await (await call(request, 'GET', '/secret')).json()) as { key: string }).key;
  const register = async (request: APIRequestContext, auth: object) => {
    const reply = await request.post(portalUrl('/v1/endpoints'), { headers: partnerHeaders(partner.token), data: { url: `${base}/old`, auth } });
    expect(reply.status()).toBe(201);
    endpointId = ((await reply.json()) as { id: string }).id;
  };
  /** Sends one event and gives its delivery. */
  const deliver = async (request: APIRequestContext): Promise<Delivery> => {
    const count = receiver.deliveries.length;
    await sendSvixMessage(request, partner.id, randomUUID());
    await pollUntil(() => receiver.deliveries.length > count, 10_000);
    const delivery = receiver.deliveries.at(-1);
    if (delivery === undefined) throw new Error('no delivery');
    return delivery;
  };
  const passes = ({ body, headers }: Delivery, key: string) => {
    try {
      new Webhook(key).verify(body, headers as Record<string, string>);
      return true;
    } catch {
      return false;
    }
  };

  test.beforeAll(async ({ request }) => {
    await ensureEventTypes(request);
    base = await receiver.start();
  });
  test.beforeEach(async ({ request }) => {
    receiver.deliveries.length = 0;
    partner = await createPartner(request, `Control ${randomUUID()}`);
  });
  test.afterAll(() => receiver.stop());

  test('REQ-2401 AC-1, AC-3: a new URL gets the next event with the new auth, and the old secret stays home', async ({ request }) => {
    await register(request, { type: 'bearer', token: 'old-secret' });
    expect((await deliver(request)).headers.authorization).toBe('Bearer old-secret');

    expect((await call(request, 'PATCH', '', { url: `${base}/new` })).status()).toBe(400);
    const moved = await call(request, 'PATCH', '', { url: `${base}/new`, auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'new-secret' } });
    expect(await moved.json()).toMatchObject({ url: `${base}/new`, auth: { type: 'apiKey', headerName: 'X-Partner-Key' }, eventTypes: [], description: '' });
    const { path, headers } = await deliver(request);
    expect([path, headers.authorization, headers['x-partner-key']]).toEqual(['/new', undefined, 'new-secret']);
    // Svix lists a custom header by its value and not as sensitive, and the portal finds it all the same.
    expect((await call(request, 'PATCH', '', { url: `${base}/third` })).status()).toBe(400);
  });

  test('REQ-2401 AC-1: the event types filter the next events, and null brings every type back', async ({ request }) => {
    await register(request, { type: 'none' });
    expect(await (await call(request, 'PATCH', '', { eventTypes: ['order.created'], description: 'Orders' })).json()).toMatchObject({
      url: `${base}/old`, eventTypes: ['order.created'], description: 'Orders',
    });
    await sendSvixMessage(request, partner.id, 'filtered');
    expect(await (await call(request, 'PATCH', '', { eventTypes: null })).json()).toMatchObject({ eventTypes: [], description: 'Orders' });
    await deliver(request);
    expect(receiver.deliveries.map((delivery) => (JSON.parse(delivery.body) as { id: string }).id)).not.toContain('filtered');
  });

  test('REQ-2402 AC-1, AC-2: both secrets pass after a rotation, and the eleventh rotation gets 409', async ({ request }) => {
    await register(request, { type: 'none' });
    const before = await secret(request);
    const reply = await call(request, 'POST', '/secret/rotate');
    expect(reply.status()).toBe(200);
    const { key } = (await reply.json()) as { key: string };
    expect([key === before, await secret(request)]).toEqual([false, key]);
    const delivery = await deliver(request);
    expect([passes(delivery, before), passes(delivery, key)]).toEqual([true, true]);
    const other = `whsec_${Buffer.alloc(24, 1).toString('base64')}`;
    expect(passes(delivery, other)).toBe(false);

    for (let count = 1; count < 10; count += 1) expect((await call(request, 'POST', '/secret/rotate')).status()).toBe(200);
    const last = await secret(request);
    expect((await call(request, 'POST', '/secret/rotate')).status()).toBe(409);
    expect(await secret(request)).toBe(last);
  });

  for (const auth of [{ type: 'none' }, { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k' }, { type: 'apiKey', key: 'k' }, { type: 'basic', username: 'acme', password: 'p' }]) {
    test(`REQ-2403 AC-1: an endpoint with ${auth.type} ${auth.headerName ?? ''} goes on, and events of the time off stay away`, async ({ request }) => {
      await register(request, auth);
      await disableEndpoint(request, partner.id, endpointId);
      await sendSvixMessage(request, partner.id, 'while-off');
      const reply = await call(request, 'POST', '/enable');
      expect([reply.status(), await reply.json()]).toMatchObject([200, { disabled: false }]);
      await deliver(request);
      expect(receiver.deliveries.map((delivery) => (JSON.parse(delivery.body) as { id: string }).id)).not.toContain('while-off');
    });
  }
});
