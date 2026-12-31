import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createPartner, disableEndpoint, ensureEventTypes, partnerHeaders, portalUrl, type Partner } from './support.js';

const SECRET = /^whsec_[A-Za-z0-9+/=]{32,}$/;

test.describe('req-2404: a partner controls its endpoint on the page', () => {
  let partner: Partner;
  let url = '';
  let id = '';
  const errors: string[] = [];

  const register = async (request: APIRequestContext, auth: object) => {
    const target = `https://partner.example/hooks/${randomUUID()}`;
    const reply = await request.post(portalUrl('/v1/endpoints'), {
      headers: partnerHeaders(partner.token),
      data: { url: target, description: 'First', eventTypes: ['order.created'], auth },
    });
    expect(reply.status()).toBe(201);
    return { url: target, id: ((await reply.json()) as { id: string }).id };
  };
  const signIn = async (page: Page) => {
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('#endpoints')).toContainText(url);
  };
  const line = (page: Page, endpointId = id) => page.locator(`[data-endpoint-id="${endpointId}"]`);
  const message = (page: Page) => page.locator('#message');

  test.beforeAll(({ request }) => ensureEventTypes(request));
  test.beforeEach(async ({ request }) => {
    errors.length = 0;
    partner = await createPartner(request, `Control page ${randomUUID()}`);
    ({ url, id } = await register(request, { type: 'bearer', token: 'old-secret' }));
  });
  test.afterEach(() => expect(errors).toEqual([]));

  test('AC-1: the form starts with the present values, saves a change, and registers again after it', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: `Change ${url}` }).click();
    await expect(page.getByLabel('Endpoint URL')).toHaveValue(url);
    await expect(page.getByLabel('Description')).toHaveValue('First');
    await expect(page.getByLabel('order.created')).toBeChecked();
    await expect(page.getByRole('button', { name: 'Register' })).toHaveCount(0);

    await page.getByLabel('product.created').check();
    await page.getByLabel('order.created').uncheck();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(message(page)).toHaveText('Endpoint changed.');
    await expect(line(page)).toContainText('Bearer token, product.created');

    // The form registers new endpoints again, and holds no value of the changed one.
    await expect(page.getByLabel('Endpoint URL')).toHaveValue('');
    await expect(page.getByLabel('product.created')).not.toBeChecked();
    await expect(page.locator('#auth-type option')).toHaveCount(4);
    const other = `https://partner.example/hooks/${randomUUID()}`;
    await page.getByLabel('Endpoint URL').fill(other);
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page.locator('#endpoints')).toContainText(`${other} (No auth, all event types)`);
    await expect(page.locator('#endpoints > li')).toHaveCount(2);
  });

  test('AC-1: a new URL asks for the auth again, and keeps the form until it is there', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: `Change ${url}` }).click();
    await page.getByLabel('Endpoint URL').fill(`${url}/moved`);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(message(page)).toContainText('auth: is required with a new URL');
    await page.locator('#auth-type').selectOption('bearer');
    await page.getByLabel('Bearer token').fill('new-secret');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(line(page)).toContainText(`${url}/moved (Bearer token, order.created)`);
    await expect(page.locator('#bearer-token')).toHaveValue('');
  });

  test('AC-1: a cancel or a delete brings the registration form back and changes nothing', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: `Change ${url}` }).click();
    await page.getByLabel('Description').fill('Second');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: 'Register' })).toBeVisible();
    await page.getByRole('button', { name: `Change ${url}` }).click();
    await expect(page.getByLabel('Description')).toHaveValue('First');
    await page.getByRole('button', { name: `Delete ${url}` }).click();
    await expect(page.getByRole('button', { name: 'Register' })).toBeVisible();
    await expect(page.getByLabel('Endpoint URL')).toHaveValue('');
  });

  test('AC-2: the secret shows after a click only, and a rotation replaces it', async ({ page, request }) => {
    const other = await register(request, { type: 'none' });
    await signIn(page);
    await expect(page.locator('body')).not.toContainText('whsec_');
    await page.getByRole('button', { name: `Signing secret of ${url}` }).click();
    const shown = page.locator('#secret-value');
    await expect(shown).toHaveText(SECRET);
    const before = (await shown.textContent()) ?? '';
    await page.getByRole('button', { name: 'Rotate secret' }).click();
    await expect(message(page)).toHaveText(`New signing secret for ${url}. The old one works for 24 hours more.`);
    await expect(shown).toHaveText(SECRET);
    await expect(shown).not.toHaveText(before);
    const stored = await request.get(portalUrl(`/v1/endpoints/${id}/secret`), { headers: partnerHeaders(partner.token) });
    expect(await stored.json()).toEqual({ key: await shown.textContent() });

    await page.getByRole('button', { name: `Signing secret of ${other.url}` }).click();
    await expect(page.locator('#secret-title')).toHaveText(`Signing secret of ${other.url}`);
    await expect(shown).toHaveText(SECRET);
    await page.getByRole('button', { name: 'Hide secret' }).click();
    await expect(page.locator('body')).not.toContainText('whsec_');
  });

  test('AC-2: a slow secret of one endpoint never shows under another', async ({ page, request }) => {
    const other = await register(request, { type: 'none' });
    await signIn(page);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**/v1/endpoints/${id}/secret`, async (route) => {
      await held;
      await route.continue();
    });
    await page.getByRole('button', { name: `Signing secret of ${url}` }).click();
    await page.getByRole('button', { name: `Signing secret of ${other.url}` }).click();
    await expect(page.locator('#secret-value')).toHaveText(SECRET);
    const shown = await page.locator('#secret-value').textContent();
    const late = page.waitForResponse(`**/v1/endpoints/${id}/secret`);
    release();
    await (await late).finished();
    await page.waitForTimeout(100);
    await expect(page.locator('#secret-value')).toHaveText(shown ?? '');
  });

  test('AC-2: no rotation starts while the secret loads, and a failed one reads the secret again', async ({ page, request }) => {
    await signIn(page);
    const rotate = page.getByRole('button', { name: 'Rotate secret' });
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**/v1/endpoints/${id}/secret`, async (route) => {
      await held;
      await route.continue();
    });
    await page.getByRole('button', { name: `Signing secret of ${url}` }).click();
    await expect(rotate).toBeDisabled();
    release();
    await expect(page.locator('#secret-value')).toHaveText(SECRET);
    const before = (await page.locator('#secret-value').textContent()) ?? '';

    // Svix rotates, and the reply gets lost on its way.
    await page.route(`**/v1/endpoints/${id}/secret/rotate`, async (route) => {
      await route.fetch();
      await route.fulfill({ status: 502, json: { error: { code: 'UPSTREAM_ERROR', message: 'The webhook service failed.' } } });
    });
    await rotate.click();
    await expect(message(page)).toHaveText('The webhook service failed.');
    await expect(page.locator('#secret-value')).toHaveText(SECRET);
    await expect(page.locator('#secret-value')).not.toHaveText(before);
    const stored = await request.get(portalUrl(`/v1/endpoints/${id}/secret`), { headers: partnerHeaders(partner.token) });
    expect(await stored.json()).toEqual({ key: await page.locator('#secret-value').textContent() });
    await expect(rotate).toBeEnabled();
  });

  test('AC-1: a save sends only the fields that differ', async ({ page, request }) => {
    await signIn(page);
    await page.getByRole('button', { name: `Change ${url}` }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(message(page)).toHaveText('Change at least one field.');
    // Another client changes the event types while the form is open.
    const other = await request.patch(portalUrl(`/v1/endpoints/${id}`), { headers: partnerHeaders(partner.token), data: { eventTypes: ['product.deleted'] } });
    expect(other.status()).toBe(200);
    await page.getByLabel('Description').fill('Second');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(message(page)).toHaveText('Endpoint changed.');
    await expect(line(page)).toContainText('product.deleted');
  });

  test('AC-3: a disabled endpoint goes on with one click', async ({ page, request }) => {
    await disableEndpoint(request, partner.id, id);
    await signIn(page);
    await expect(line(page)).toContainText('Disabled. It gets no webhooks, and events of this time never arrive.');
    await page.getByRole('button', { name: `Turn on ${url}` }).click();
    await expect(message(page)).toHaveText('Endpoint turned on.');
    await expect(line(page)).not.toContainText('Disabled');
    await expect(page.getByRole('button', { name: `Turn on ${url}` })).toHaveCount(0);
  });
});
