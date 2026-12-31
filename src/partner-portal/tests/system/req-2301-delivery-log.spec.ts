import { randomUUID } from 'node:crypto';
import { validateEvent } from '@svix-webhooks-experiment/api-events';
import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  createPartner,
  disableEndpoint,
  ensureEventTypes,
  nextAttemptOf,
  p95,
  partnerHeaders,
  pollUntil,
  portalUrl,
  sendSvixMessage,
  TestReceiver,
  type Partner,
} from './support.js';

interface Attempt {
  id: string;
  messageId: string;
  eventId: string | null;
  eventType: string;
  status: string;
  statusCode: number | null;
  response: string;
  trigger: string;
}
interface Page {
  data: Attempt[];
  nextCursor: string | null;
}

test.describe('req-2301 to req-2305: a partner finds and repairs failed deliveries on real Svix', () => {
  const receiver = new TestReceiver();
  let base = '';
  let partner: Partner;
  let endpointId = '';

  const register = async (request: APIRequestContext, path: string) => {
    const reply = await request.post(portalUrl('/v1/endpoints'), {
      headers: partnerHeaders(partner.token),
      data: { url: `${base}/${path}`, auth: { type: 'none' } },
    });
    expect(reply.status()).toBe(201);
    return ((await reply.json()) as { id: string }).id;
  };
  const list = async (request: APIRequestContext, query = '') => {
    const reply = await request.get(portalUrl(`/v1/endpoints/${endpointId}/attempts${query}`), { headers: partnerHeaders(partner.token) });
    expect(reply.status()).toBe(200);
    return (await reply.json()) as Page;
  };
  const post = (request: APIRequestContext, path: string, data?: object) =>
    request.post(portalUrl(`/v1/endpoints/${endpointId}/${path}`), { headers: partnerHeaders(partner.token), ...(data ? { data } : {}) });
  /** Sends one event and waits until the log holds one more attempt. */
  const deliver = async (request: APIRequestContext, eventId: string) => {
    const before = (await list(request, '?limit=50')).data.length;
    await sendSvixMessage(request, partner.id, eventId);
    await expect.poll(async () => (await list(request, '?limit=50')).data.length).toBe(before + 1);
  };

  test.beforeAll(async ({ request }) => {
    await ensureEventTypes(request);
    base = await receiver.start();
  });
  test.beforeEach(async ({ request }) => {
    receiver.deliveries.length = 0;
    receiver.answer = { status: 204 };
    partner = await createPartner(request, `Deliveries ${randomUUID()}`);
    endpointId = await register(request, 'main');
  });
  test.afterAll(() => receiver.stop());

  test('REQ-2301 AC-1 and REQ-2302 AC-1: the log shows a failure, and a retry repairs it', async ({ request }) => {
    receiver.answer = { status: 500, body: 'database is down' };
    await deliver(request, 'event-1');
    const [failed] = (await list(request, '?status=failed')).data;
    expect(failed).toMatchObject({
      eventId: 'event-1', eventType: 'product.created', status: 'failed', statusCode: 500, response: 'database is down', trigger: 'automatic',
    });

    receiver.answer = { status: 204 };
    expect((await post(request, `messages/${failed?.messageId}/retry`)).status()).toBe(202);
    await expect.poll(async () => (await list(request)).data[0]).toMatchObject({ status: 'delivered', trigger: 'manual', messageId: failed?.messageId });
    expect(receiver.deliveries.map((delivery) => delivery.headers['svix-id'])).toEqual([failed?.messageId, failed?.messageId]);
  });

  test('REQ-2301 AC-2: the pages hold each attempt once, and a made-up cursor gives no fault', async ({ request }) => {
    for (const id of ['a', 'b', 'c']) await deliver(request, `event-${id}`);
    const first = await list(request, '?limit=2');
    const second = await list(request, `?limit=2&cursor=${first.nextCursor}`);
    expect([...first.data, ...second.data].map((attempt) => attempt.eventId)).toEqual(['event-c', 'event-b', 'event-a']);
    expect(second.nextCursor).toBeNull();
    const madeUp = await request.get(portalUrl(`/v1/endpoints/${endpointId}/attempts?cursor=atmpt_zz`), { headers: partnerHeaders(partner.token) });
    expect(madeUp.status()).toBe(400);
  });

  test('REQ-2303 AC-1: a replay sends the failed message only', async ({ request }) => {
    const since = new Date().toISOString();
    await deliver(request, 'arrived');
    receiver.answer = { status: 503 };
    await deliver(request, 'lost');
    receiver.answer = { status: 204 };
    // The newest attempt failed, so the replay waits for a test event that arrives.
    expect((await post(request, 'replay', { since })).status()).toBe(409);
    expect((await post(request, 'test', { eventType: 'product.created' })).status()).toBe(202);
    await expect.poll(async () => (await list(request)).data[0]?.status).toBe('delivered');
    receiver.deliveries.length = 0;
    expect((await post(request, 'replay', { since })).status()).toBe(202);
    await pollUntil(() => receiver.deliveries.length > 0, 10_000);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(receiver.deliveries.map((delivery) => (JSON.parse(delivery.body) as { id: string }).id)).toEqual(['lost']);
  });

  test('REQ-2302: a retry that fails ends the automatic tries of Svix, as the page and the contract say', async ({ request }) => {
    receiver.answer = { status: 500 };
    await deliver(request, 'event-1');
    const messageId = (await list(request)).data[0]?.messageId ?? '';
    expect(await nextAttemptOf(request, partner.id, messageId)).not.toBeNull();
    expect((await post(request, `messages/${messageId}/retry`)).status()).toBe(202);
    await expect.poll(async () => (await list(request)).data[0]?.trigger).toBe('manual');
    expect(await nextAttemptOf(request, partner.id, messageId)).toBeNull();
  });

  test('REQ-2305 AC-1: a change of the filter clears the old rows, even when the load fails', async ({ page, request }) => {
    await deliver(request, 'event-1');
    await page.goto('/');
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: `Deliveries of ${base}/main` }).click();
    await expect(page.locator('#attempts tr')).toHaveCount(1);
    await page.route('**/attempts?status=failed', (route) => route.abort());
    await page.getByLabel('Show').selectOption('failed');
    await expect(page.locator('#attempts tr')).toHaveCount(0);
  });

  test('REQ-2304 AC-2: a valid test event reaches one endpoint, and a disabled one gets 409', async ({ request }) => {
    const other = await register(request, 'other');
    for (const eventType of ['product.created', 'order.status-changed']) {
      expect((await post(request, 'test', { eventType })).status()).toBe(202);
    }
    await pollUntil(() => receiver.deliveries.length === 2, 10_000);
    for (const delivery of receiver.deliveries) {
      expect(delivery.path).toBe('/main');
      expect(validateEvent(JSON.parse(delivery.body))).toEqual({ valid: true });
    }
    await disableEndpoint(request, partner.id, other);
    endpointId = other;
    expect((await post(request, 'test', { eventType: 'product.created' })).status()).toBe(409);
  });

  test('NFR-002: a page of 20 attempts takes under 500 ms at p95', async ({ request }) => {
    for (let count = 0; count < 20; count += 1) await sendSvixMessage(request, partner.id, `event-${count}`);
    await expect.poll(async () => (await list(request)).data.length, { timeout: 15_000 }).toBe(20);
    const samples: number[] = [];
    for (let count = 0; count < 20; count += 1) {
      const start = performance.now();
      await list(request);
      samples.push(performance.now() - start);
    }
    expect(p95(samples)).toBeLessThan(500);
  });

  test('REQ-2305 AC-1, AC-2: the page shows markup as text, retries, replays, and sends a test event', async ({ page, request }) => {
    const markup = '<img src=x onerror="document.title=\'broken\'">';
    receiver.answer = { status: 500, body: markup };
    await deliver(request, 'event-1');
    receiver.answer = { status: 204 };

    await page.goto('/');
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: `Deliveries of ${base}/main` }).click();
    const rows = page.locator('#attempts tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('failed (500)');
    await expect(rows.first()).toContainText('product.created');
    await expect(rows.first()).toContainText(markup);
    expect(await page.locator('#attempts img').count()).toBe(0);

    await rows.first().getByRole('button', { name: /^Retry/ }).click();
    await expect(page.locator('#message')).toHaveText('Retry sent. Refresh to see the result.');
    await expect.poll(() => receiver.deliveries.length).toBe(2);

    await page.getByLabel('Test event').selectOption('order.created');
    await page.getByRole('button', { name: 'Send test event' }).click();
    await expect(page.locator('#message')).toHaveText('Test event sent. Refresh to see the result.');
    await expect.poll(() => receiver.deliveries.length).toBe(3);

    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(rows).toHaveCount(3);
    await page.getByLabel('Show').selectOption('failed');
    await expect(rows).toHaveCount(1);

    const hourAgo = await page.evaluate(() => {
      const date = new Date(Date.now() - 3_600_000);
      // Chromium drops the seconds of a value that ends in :00, and Playwright then calls it malformed.
      date.setSeconds(1);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
    });
    await page.getByLabel('Send failed events again since (your local time)').fill(hourAgo);
    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(page.locator('#message')).toHaveText('Replay started. Refresh to see the results.');
    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(page.locator('#message')).toHaveText('Too many requests.');
  });
});
