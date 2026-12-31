// REGRESSION-CANDIDATE: covers a partner who repairs a failed delivery alone, tagged for human review
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { EndToEndStack, bearerHeader, callJson, coreApiUrl, localUrl, portalUrl, required, waitFor } from './support.js';

const RECEIVER_PORT = 3810;
const FLOW_WAIT_MS = 30_000;

test.describe('req-2306-self-repair: a partner finds and repairs a failed delivery on the page', () => {
  const stack = new EndToEndStack();
  const readToken = randomBytes(32).toString('base64url');

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await stack.startCore();
  });
  test.afterAll(() => stack.stop());

  test('AC-1, AC-2: the partner sees the failure, starts the receiver, retries, and tests it', async ({ page }) => {
    test.setTimeout(120_000);
    const headers = bearerHeader(stack.partner?.token ?? '');
    const url = `${localUrl(RECEIVER_PORT)}/webhooks`;
    const endpoint = await callJson<{ id: string }>(portalUrl('/v1/endpoints'), { method: 'POST', headers, body: { url, auth: { type: 'none' } } });
    expect(endpoint.status).toBe(201);
    const secret = await callJson<{ key: string }>(portalUrl(`/v1/endpoints/${endpoint.body.id}/secret`), { headers });

    // The receiver does not run yet, so the first delivery fails.
    const product = await callJson<{ id: string }>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      body: { name: 'Lost product', price: { amount: 100, currency: 'GBP' } },
    });
    expect(product.status).toBe(201);

    await stack.signIn(page);
    await page.getByRole('button', { name: `Deliveries of ${url}` }).click();
    const rows = page.locator('#attempts tr');
    await expect(async () => {
      await page.getByRole('button', { name: 'Refresh' }).click();
      await expect(rows.first()).toContainText('failed', { timeout: 500 });
    }).toPass({ timeout: FLOW_WAIT_MS });
    await expect(rows.first()).toContainText('product.created');

    await stack.startService('partner-receiver', RECEIVER_PORT, {
      RECEIVER_SIGNING_SECRET: secret.body.key,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: readToken,
    });
    const received = async () => {
      const reply = await callJson<{ data: { eventType: string; data: { id: string } }[] }>(`${localUrl(RECEIVER_PORT)}/v1/events?limit=100`, {
        headers: bearerHeader(readToken),
      });
      return reply.body.data;
    };

    await rows.last().getByRole('button', { name: /^Retry/ }).click();
    await waitFor(async () => (await received()).some((event) => event.data.id === product.body.id), FLOW_WAIT_MS, 'the retry arrives');

    await page.getByLabel('Test event').selectOption('order.created');
    await page.getByRole('button', { name: 'Send test event' }).click();
    await waitFor(async () => (await received()).some((event) => event.eventType === 'order.created'), FLOW_WAIT_MS, 'the test event arrives');
  });
});
