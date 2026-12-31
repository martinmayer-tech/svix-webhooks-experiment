import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';
import { createPartner, lineStream, OPERATOR_TOKEN, send, type LogLine } from './portal-support.js';

interface Attempt {
  id: string;
  messageId: string;
  status: string;
  response: string;
}
interface Page {
  data: Attempt[];
  nextCursor: string | null;
}

describe('req-2301-delivery-log: a partner reads the attempts of its own endpoint', () => {
  let app: FastifyInstance;
  let svix: FakeSvix;
  let partner: { id: string; token: string };
  let endpointId: string;
  const lines: LogLine[] = [];
  const list = (query = '', token = partner.token) => send(app, 'GET', `/v1/endpoints/${endpointId}/attempts${query}`, token);

  beforeEach(async () => {
    lines.length = 0;
    svix = createFakeSvix();
    app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: true, allowPrivateHosts: true, logStream: lineStream(lines) });
    partner = await createPartner(app);
    const created = await send(app, 'POST', '/v1/endpoints', partner.token, { url: 'http://127.0.0.1/a', auth: { type: 'none' } });
    endpointId = created.json<{ id: string }>().id;
  });
  afterEach(() => app.close());

  it('AC-1: each attempt shows every field, newest first, and status filters them', async () => {
    const failedAt = new Date('2026-12-30T10:00:00.000Z');
    const messageId = svix.addAttempt(partner.id, endpointId, {
      status: 2, statusCode: 500, response: 'broken', durationMs: 12, createdAt: failedAt, eventType: 'order.created', eventId: 'event-1',
    });
    svix.addAttempt(partner.id, endpointId, { messageId, manual: true, eventType: 'order.created', eventId: 'event-1' });
    svix.addAttempt(partner.id, endpointId, { status: 2, statusCode: 0, response: 'requests to this IP range are blocked' });
    svix.addAttempt(partner.id, endpointId, { status: 1 });
    svix.addAttempt(partner.id, endpointId, { status: 3 });

    const { data, nextCursor } = (await list()).json<Page>();
    expect(nextCursor).toBeNull();
    expect(data.map((attempt) => attempt.status)).toEqual(['sending', 'pending', 'failed', 'delivered', 'failed']);
    expect(data[4]).toEqual({
      id: expect.stringMatching(/^atmpt_/) as string, messageId, eventId: 'event-1', eventType: 'order.created', status: 'failed',
      statusCode: 500, response: 'broken', durationMs: 12, trigger: 'automatic', createdAt: failedAt.toISOString(),
    });
    expect(data[3]).toMatchObject({ trigger: 'manual', statusCode: 204 });
    expect(data[2]).toMatchObject({ statusCode: null, eventId: null, response: 'No HTTP response came.' });
    expect((await list('?status=failed')).json<Page>().data).toHaveLength(2);
    expect((await list('?status=delivered')).json<Page>().data).toHaveLength(1);
  });

  it('AC-1: a long response is cut to 1,000 characters, and no log line holds it', async () => {
    svix.addAttempt(partner.id, endpointId, { status: 2, response: `${'é'.repeat(999)}😀RESPONSE-MARKER` });
    const [attempt] = (await list()).json<Page>().data;
    expect([...(attempt?.response ?? '')]).toHaveLength(1000);
    expect(attempt?.response.endsWith('😀')).toBe(true);
    expect(JSON.stringify(lines)).not.toContain('é');
  });

  it('AC-2: the cursor walks every attempt once, and reads each message at most 10 at a time', async () => {
    for (let count = 0; count < 45; count += 1) svix.addAttempt(partner.id, endpointId);
    const seen: string[] = [];
    let query = '';
    const sizes: number[] = [];
    for (;;) {
      const { data, nextCursor } = (await list(query)).json<Page>();
      sizes.push(data.length);
      seen.push(...data.map((attempt) => attempt.id));
      if (nextCursor === null) break;
      query = `?cursor=${nextCursor}`;
    }
    expect(sizes).toEqual([20, 20, 5]);
    expect(new Set(seen).size).toBe(45);
    expect(svix.peakMessageReads()).toBe(10);
    expect((await list('?limit=50')).json<Page>().data).toHaveLength(45);
  });

  it('AC-2: parallel pages of one partner share its 10 reads', async () => {
    for (let count = 0; count < 30; count += 1) svix.addAttempt(partner.id, endpointId);
    const pages = await Promise.all(Array.from({ length: 5 }, () => list('?limit=50')));
    expect(pages.map((page) => page.json<Page>().data.length)).toEqual([30, 30, 30, 30, 30]);
    expect(svix.peakMessageReads()).toBe(10);
  });

  it.each([
    ['limit', '?limit=0'], ['limit', '?limit=51'], ['limit', '?limit=1e1'], ['limit', '?limit=5&limit=6'],
    ['status', '?status=broken'], ['status', '?status=toString'], ['cursor', '?cursor=zzz'], ['cursor', '?cursor='],
    ['cursor', `?cursor=atmpt_${'a'.repeat(26)}`], ['cursor', `?cursor=atmpt_${'a'.repeat(28)}`], ['state', '?state=failed'],
  ])('AC-2: a bad %s in %s gets 400 that names it', async (field, query) => {
    const reply = await list(query);
    expect(reply.statusCode).toBe(400);
    expect(reply.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field }] } });
  });

  it('AC-2: a cursor that Svix refuses gets 400, and any other Svix fault gets 502 with no Svix text', async () => {
    svix.failNextDelivery(422);
    const refused = await list(`?cursor=atmpt_${'z'.repeat(27)}`);
    expect([refused.statusCode, refused.json<{ error: { details: object[] } }>().error.details[0]]).toMatchObject([400, { field: 'cursor' }]);
    svix.failNextDelivery(422);
    expect((await list()).statusCode).toBe(502);
    svix.failNextDelivery(500);
    const failed = await list();
    expect(failed.statusCode).toBe(502);
    expect(failed.body + JSON.stringify(lines)).not.toContain(SVIX_FAULT_SENTINEL);
  });

  it('AC-3: the endpoint of another partner gets 404 on each delivery route, and Svix sends nothing', async () => {
    const other = await createPartner(app);
    const messageId = svix.addAttempt(partner.id, endpointId, { status: 2 });
    const base = `/v1/endpoints/${endpointId}`;
    const calls: ['GET' | 'POST', string, object?][] = [
      ['GET', `${base}/attempts`],
      ['POST', `${base}/messages/${messageId}/retry`],
      ['POST', `${base}/replay`, { since: new Date(Date.now() - 1000).toISOString() }],
      ['POST', `${base}/test`, { eventType: 'product.created' }],
    ];
    for (const [method, url, body] of calls) {
      expect((await send(app, method, url, other.token, body)).statusCode, url).toBe(404);
      expect((await send(app, method, url, 'wrong', body)).statusCode, url).toBe(401);
    }
    expect(svix.sends()).toEqual([]);
  });
});
