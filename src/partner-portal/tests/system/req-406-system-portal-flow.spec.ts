import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  TestReceiver,
  createPartner,
  ensureEventTypes,
  operatorHeaders,
  p95,
  partnerHeaders,
  pollUntil,
  portalUrl,
  sendSvixMessage,
} from './support.js';

const secrets = {
  bearer: `bearer-${randomUUID()}`,
  apiKey: `key-${randomUUID()}`,
  password: `pass-${randomUUID()}`,
};

test.describe('req-406-system-portal-flow: the portal against a real Svix server', () => {
  const receiver = new TestReceiver();
  let receiverUrl = '';

  test.beforeAll(async ({ request }) => {
    receiverUrl = await receiver.start();
    await ensureEventTypes(request);
  });

  test.afterAll(async () => {
    await receiver.stop();
  });

  test('AC-1: a delivery reaches each endpoint with its auth header and a Svix signature', async ({ request }) => {
    const partner = await createPartner(request, `Acme ${randomUUID()}`);
    const auths = [
      { path: '/none', auth: { type: 'none' } },
      { path: '/bearer', auth: { type: 'bearer', token: secrets.bearer } },
      { path: '/api-key', auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: secrets.apiKey } },
      { path: '/basic', auth: { type: 'basic', username: 'acme', password: secrets.password } },
    ];
    for (const { path, auth } of auths) {
      const response = await request.post(portalUrl('/v1/endpoints'), {
        headers: partnerHeaders(partner.token),
        data: { url: `${receiverUrl}${path}`, auth },
      });
      expect(response.status(), path).toBe(201);
    }

    await sendSvixMessage(request, partner.id, `evt-${randomUUID()}`);
    const mine = () => receiver.deliveries.filter((d) => auths.some((a) => d.path === a.path));
    await pollUntil(() => mine().length >= 4, 20_000);

    const byPath = new Map(mine().map((d) => [d.path, d.headers]));
    expect(byPath.get('/none')?.['authorization']).toBeUndefined();
    expect(byPath.get('/bearer')?.['authorization']).toBe(`Bearer ${secrets.bearer}`);
    expect(byPath.get('/api-key')?.['x-partner-key']).toBe(secrets.apiKey);
    const basic = Buffer.from(`acme:${secrets.password}`).toString('base64');
    expect(byPath.get('/basic')?.['authorization']).toBe(`Basic ${basic}`);
    for (const headers of byPath.values()) {
      expect(headers['svix-signature']).toMatch(/^v1,/);
    }
  });

  test('AC-2: secrets stay hidden and partners stay apart', async ({ request }) => {
    const a = await createPartner(request, `Partner A ${randomUUID()}`);
    const b = await createPartner(request, `Partner B ${randomUUID()}`);
    const bodies: string[] = [];
    const create = async (token: string, auth: unknown) => {
      const response = await request.post(portalUrl('/v1/endpoints'), {
        headers: partnerHeaders(token),
        data: { url: `${receiverUrl}/isolation`, auth, eventTypes: ['order.created'] },
      });
      expect(response.status()).toBe(201);
      const text = await response.text();
      bodies.push(text);
      return JSON.parse(text) as { id: string };
    };
    const endpointA = await create(a.token, { type: 'bearer', token: secrets.bearer });
    const endpointB = await create(b.token, { type: 'basic', username: 'bee', password: secrets.password });

    for (const [token, foreign] of [
      [a.token, endpointB.id],
      [b.token, endpointA.id],
    ] as const) {
      const read = await request.get(portalUrl(`/v1/endpoints/${foreign}`), { headers: partnerHeaders(token) });
      expect(read.status()).toBe(404);
      const remove = await request.delete(portalUrl(`/v1/endpoints/${foreign}`), { headers: partnerHeaders(token) });
      expect(remove.status()).toBe(404);
    }

    for (const token of [a.token, b.token]) {
      const list = await request.get(portalUrl('/v1/endpoints'), { headers: partnerHeaders(token) });
      expect(list.status()).toBe(200);
      const text = await list.text();
      bodies.push(text);
      expect((JSON.parse(text) as { data: unknown[] }).data).toHaveLength(1);
    }
    const partners = await request.get(portalUrl('/v1/partners'), { headers: operatorHeaders() });
    bodies.push(await partners.text());

    for (const body of bodies) {
      for (const secret of [secrets.bearer, secrets.password, a.token, b.token]) {
        expect(body).not.toContain(secret);
      }
      expect(body).not.toContain('tokenSha256');
    }
  });

  test('AC-3: the p95 registration time is under 500 ms over 20 registrations', async ({ request }) => {
    const partner = await createPartner(request, `Latency ${randomUUID()}`);
    const samples: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const started = performance.now();
      const response = await request.post(portalUrl('/v1/endpoints'), {
        headers: partnerHeaders(partner.token),
        data: { url: `${receiverUrl}/latency/${i}`, auth: { type: 'bearer', token: secrets.bearer } },
      });
      samples.push(performance.now() - started);
      expect(response.status()).toBe(201);
    }
    const value = p95(samples);
    console.log(`registration p95: ${Math.round(value)} ms over ${samples.length} registrations`);
    expect(value).toBeLessThan(500);
  });
});
