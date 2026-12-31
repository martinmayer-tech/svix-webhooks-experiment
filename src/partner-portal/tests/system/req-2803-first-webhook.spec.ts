// REQ-2803: a partner follows the quick start of the developer page to a verified webhook, on a real Svix server.
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { COMMANDS, RunningSample } from '../samples.js';
import { createPartner, ensureEventTypes, partnerHeaders, portalUrl, TestReceiver, type Partner } from './support.js';

/** Registers an address on the page, and returns the signing secret that the page shows. */
async function register(page: Page, url: string): Promise<string> {
  await page.getByLabel('Endpoint URL').fill(url);
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.getByRole('button', { name: `Signing secret of ${url}`, exact: true }).click();
  await expect(page.locator('#secret-value')).toHaveText(/^whsec_/);
  return (await page.locator('#secret-value').textContent()) ?? '';
}

async function sendTestEvent(page: Page, url: string): Promise<void> {
  await page.getByRole('button', { name: `Deliveries of ${url}`, exact: true }).click();
  await page.getByRole('button', { name: 'Send test event' }).click();
}

const newestRow = async (page: Page, text: string) => {
  await expect(async () => {
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.locator('#attempts tr').first()).toContainText(text, { timeout: 500 });
  }).toPass({ timeout: 15_000 });
};

test.describe('req-2803-first-webhook: the quick start leads to a verified webhook', () => {
  let partner: Partner;

  test.beforeEach(async ({ page, request }) => {
    await ensureEventTypes(request);
    partner = await createPartner(request, `Kit ${randomUUID()}`);
    await page.goto('/developers');
  });

  const signIn = async (page: Page) => {
    await page.getByRole('link', { name: 'partner portal' }).click();
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
  };

  for (const file of Object.keys(COMMANDS)) {
    test(`AC-1: the steps work with ${file}`, async ({ page }) => {
      const download = page.waitForEvent('download');
      await page.getByRole('link', { name: file, exact: true }).click();
      expect((await download).suggestedFilename()).toBe(file);

      const sample = new RunningSample(file);
      const port = await sample.reservePort();
      try {
        await signIn(page);
        const secret = await register(page, sample.url);
        await sample.start(secret, port);
        await sendTestEvent(page, sample.url);
        await expect.poll(() => sample.output, { timeout: 15_000 }).toMatch(/The signature is right: product\.created msg_\w+/);
        await newestRow(page, 'delivered');
      } finally {
        await sample.stop();
      }
    });
  }

  test('AC-2: the secret of another endpoint gives 401, and the steps of the page repair it', async ({ page }) => {
    const sample = new RunningSample('receiver.mjs');
    const port = await sample.reservePort();
    try {
      await signIn(page);
      const wrong = await register(page, `${sample.url}?old`);
      await expect(page.getByLabel('Endpoint URL')).toHaveValue('');
      const right = await register(page, sample.url);
      // Another log hides this secret, so nobody copies it for the wrong endpoint.
      await page.getByRole('button', { name: `Deliveries of ${sample.url}?old`, exact: true }).click();
      await expect(page.locator('#secret')).toBeHidden();
      expect(right).not.toBe(wrong);
      await sample.start(wrong, port);
      await sendTestEvent(page, sample.url);
      await newestRow(page, '401');
      expect(sample.output).toContain('The signature is wrong. Check WEBHOOK_SECRET.');
      await sample.halt();
      await sample.start(right, port);
      await page.getByRole('button', { name: 'Send test event' }).click();
      await newestRow(page, 'delivered');
    } finally {
      await sample.stop();
    }
  });

  test('the page is right that a redirect counts as a failure', async ({ request }) => {
    const receiver = new TestReceiver();
    const base = await receiver.start();
    try {
      receiver.answer = { status: 302 };
      const headers = partnerHeaders(partner.token);
      const created = await request.post(portalUrl('/v1/endpoints'), { headers, data: { url: base, auth: { type: 'none' } } });
      const { id } = (await created.json()) as { id: string };
      await request.post(portalUrl(`/v1/endpoints/${id}/test`), { headers, data: { eventType: 'product.created' } });
      const attempts = async () => ((await (await request.get(portalUrl(`/v1/endpoints/${id}/attempts`), { headers })).json()) as { data: { status: string; statusCode: number }[] }).data;
      await expect.poll(async () => (await attempts())[0]).toMatchObject({ status: 'failed', statusCode: 302 });
    } finally {
      await receiver.stop();
    }
  });
});
