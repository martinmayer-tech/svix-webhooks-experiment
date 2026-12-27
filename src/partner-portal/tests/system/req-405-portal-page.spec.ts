import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createPartner, ensureEventTypes } from './support.js';

test.describe('req-405-portal-page: the portal page in a browser', () => {
  test.beforeAll(async ({ request }) => {
    await ensureEventTypes(request);
  });

  test('AC-1: the page and script carry the policy and nosniff headers', async ({ request }) => {
    for (const path of ['/', '/app.js']) {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-security-policy']).toBe("default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      expect(response.headers()['x-content-type-options']).toBe('nosniff');
    }
  });

  test('AC-2: a partner signs in, registers a Bearer endpoint, and deletes it', async ({ page, request }) => {
    const partner = await createPartner(request, `Browser ${randomUUID()}`);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto('/');
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('#endpoints')).toContainText('No endpoints yet.');

    const url = `https://partner.example/hooks/${randomUUID()}`;
    await page.getByLabel('Endpoint URL').fill(url);
    await page.getByLabel('order.created').check();
    await page.getByLabel('Auth').selectOption('bearer');
    await page.getByLabel('Bearer token').fill('browser-secret-1');
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page.locator('#message')).toHaveText('Endpoint registered.');
    await expect(page.locator('#endpoints')).toContainText(url);
    await expect(page.locator('#endpoints')).toContainText('Bearer token, order.created');
    await expect(page.locator('body')).not.toContainText('browser-secret-1');

    await page.getByRole('button', { name: `Delete ${url}` }).click();
    await expect(page.locator('#message')).toHaveText('Endpoint deleted.');
    await expect(page.locator('#endpoints')).toContainText('No endpoints yet.');
    expect(errors).toEqual([]);
  });

  test('AC-3: a wrong token shows the 401 message and no list', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Partner token').fill(`pp.app_${'x'.repeat(20)}.${'y'.repeat(43)}`);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('#message')).toHaveText('The token is missing or wrong.');
    await expect(page.locator('#workspace')).toBeHidden();
  });
});
