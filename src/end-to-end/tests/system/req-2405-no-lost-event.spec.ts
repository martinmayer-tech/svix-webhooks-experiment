// REGRESSION-CANDIDATE: covers a secret rotation and a receiver move with no lost event, tagged for human review
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { EndToEndStack, bearerHeader, callJson, coreApiUrl, localUrl, portalUrl, required, waitFor } from './support.js';

const OLD_PORT = 3811;
const NEW_PORT = 3812;
const FLOW_WAIT_MS = 30_000;
const AUTH_TOKEN_OLD = randomBytes(24).toString('base64url');
const AUTH_TOKEN_NEW = randomBytes(24).toString('base64url');

test.describe('req-2405-no-lost-event: a rotation and a move lose no event', () => {
  const stack = new EndToEndStack();
  const readToken = randomBytes(32).toString('base64url');

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await stack.startCore();
  });
  test.afterAll(() => stack.stop());

  const startReceiver = (port: number, secret: string, token: string) =>
    stack.startService('partner-receiver', port, {
      RECEIVER_SIGNING_SECRET: secret,
      RECEIVER_AUTH_TYPE: 'bearer',
      RECEIVER_AUTH_TOKEN: token,
      RECEIVER_READ_TOKEN: readToken,
    });
  /** Changes a product through the API and gives its id. */
  const createProduct = async (name: string) => {
    const product = await callJson<{ id: string }>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      body: { name, price: { amount: 100, currency: 'GBP' } },
    });
    expect(product.status).toBe(201);
    return product.body.id;
  };
  const productsAt = async (port: number) => {
    const reply = await callJson<{ data: { data: { id: string } }[] }>(`${localUrl(port)}/v1/events?limit=100`, { headers: bearerHeader(readToken) });
    return reply.body.data.map((event) => event.data.id);
  };
  const arrives = (port: number, id: string) => waitFor(async () => (await productsAt(port)).includes(id), FLOW_WAIT_MS, `${id} arrives at ${port}`);

  test('AC-1, AC-2: the old receiver works after the rotation, and the new one after the move', async ({ page }) => {
    test.setTimeout(120_000);
    const headers = bearerHeader(stack.partner?.token ?? '');
    const oldUrl = `${localUrl(OLD_PORT)}/webhooks`;
    const newUrl = `${localUrl(NEW_PORT)}/webhooks`;
    const endpoint = await callJson<{ id: string }>(portalUrl('/v1/endpoints'), {
      method: 'POST',
      headers,
      body: { url: oldUrl, auth: { type: 'bearer', token: AUTH_TOKEN_OLD } },
    });
    expect(endpoint.status).toBe(201);

    await stack.signIn(page);
    await page.getByRole('button', { name: `Signing secret of ${oldUrl}` }).click();
    const shown = page.locator('#secret-value');
    await expect(shown).toHaveText(/^whsec_/);
    const oldSecret = (await shown.textContent()) ?? '';
    await startReceiver(OLD_PORT, oldSecret, AUTH_TOKEN_OLD);

    await page.getByRole('button', { name: 'Rotate secret' }).click();
    await expect(page.locator('#message')).toContainText('New signing secret for ');
    const newSecret = (await shown.textContent()) ?? '';
    expect(newSecret).not.toBe(oldSecret);
    const first = await createProduct('After the rotation');
    await arrives(OLD_PORT, first);

    await startReceiver(NEW_PORT, newSecret, AUTH_TOKEN_NEW);
    await page.getByRole('button', { name: `Change ${oldUrl}` }).click();
    await page.getByLabel('Endpoint URL').fill(newUrl);
    await page.locator('#auth-type').selectOption('bearer');
    await page.getByLabel('Bearer token').fill(AUTH_TOKEN_NEW);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#message')).toHaveText('Endpoint changed.');
    const second = await createProduct('After the move');
    await arrives(NEW_PORT, second);

    expect([await productsAt(OLD_PORT), await productsAt(NEW_PORT)]).toEqual([[first], [second]]);
    // One attempt for each event means that no receiver refused a delivery.
    const log = await callJson<{ data: { status: string }[] }>(portalUrl(`/v1/endpoints/${endpoint.body.id}/attempts`), { headers });
    expect(log.body.data.map((attempt) => attempt.status)).toEqual(['delivered', 'delivered']);
  });
});
