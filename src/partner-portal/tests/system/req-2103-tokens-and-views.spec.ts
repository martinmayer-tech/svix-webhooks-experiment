import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createPartner, disableEndpoint, operatorHeaders, partnerHeaders, portalUrl } from './support.js';

test.describe('req-2103-safe-reissue and req-2104-disabled-mark: against a real Svix server', () => {
  test('REQ-2103 AC-3: a reissue leaves the next token as the only one that works', async ({ request }) => {
    const partner = await createPartner(request, `Reissue ${randomUUID()}`);
    const reply = await request.post(portalUrl(`/v1/partners/${partner.id}/token`), { headers: operatorHeaders() });
    expect(reply.status()).toBe(200);
    const { token, oldTokenRevoked } = (await reply.json()) as { token: string; oldTokenRevoked: boolean };
    expect(oldTokenRevoked).toBe(true);
    const statusWith = async (value: string) =>
      (await request.get(portalUrl('/v1/endpoints'), { headers: partnerHeaders(value) })).status();
    expect(await statusWith(token)).toBe(200);
    expect(await statusWith(partner.token)).toBe(401);
  });

  test('REQ-2104 AC-2: the page marks an endpoint that Svix disabled', async ({ page, request }) => {
    const partner = await createPartner(request, `Disabled ${randomUUID()}`);
    const register = async (path: string) => {
      const reply = await request.post(portalUrl('/v1/endpoints'), {
        headers: partnerHeaders(partner.token),
        data: { url: `https://partner.example/${path}`, auth: { type: 'none' } },
      });
      expect(reply.status()).toBe(201);
      return (await reply.json()) as { id: string; disabled: boolean };
    };
    const healthy = await register('healthy');
    const stopped = await register('stopped');
    expect([healthy.disabled, stopped.disabled]).toEqual([false, false]);
    await disableEndpoint(request, partner.id, stopped.id);

    await page.goto('/');
    await page.getByLabel('Partner token').fill(partner.token);
    await page.getByRole('button', { name: 'Sign in' }).click();
    const lineOf = (id: string) => page.locator(`[data-endpoint-id="${id}"]`);
    await expect(lineOf(stopped.id)).toContainText('Disabled. It gets no webhooks.');
    await expect(lineOf(healthy.id)).not.toContainText('Disabled');
  });
});
