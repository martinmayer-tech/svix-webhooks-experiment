import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { expect, test } from '@playwright/test';
import { BFF_ORIGIN, rowIds, rows, SiteStack } from './support.js';

const stack = new SiteStack();

test.describe('req-603-filter-paging-detail: filter, older page, and one webhook', () => {
  test.beforeEach(async () => {
    await stack.fresh();
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('AC-1: the type filter shows only the chosen type and leaves the summary total', async ({ page }) => {
    const sent = await stack.deliverAll([
      'product.created',
      'customer.created',
      'order.created',
      'customer.created',
      'product.created',
      'order.created',
    ]);
    const listUrls: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin === BFF_ORIGIN && url.pathname === '/v1/webhooks') listUrls.push(url.search);
    });

    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(6);
    await expect(page.locator('#summary-total')).toHaveText('6');

    // The filter holds All event types first, then the 11 types in the config order.
    const options = await page
      .locator('#type-filter option')
      .evaluateAll((items) => items.map((item) => [(item as HTMLOptionElement).value, item.textContent]));
    expect(options).toEqual([['', 'All event types'], ...EVENT_TYPES.map((type) => [type, type])]);

    await page.locator('#type-filter').selectOption('customer.created');

    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).locator('td[data-column="type"]')).toHaveText(['customer.created', 'customer.created']);
    expect(await rowIds(page)).toEqual(
      sent.filter((event) => event.type === 'customer.created').map((event) => event.svixId).reverse(),
    );
    await expect(page.locator('#summary-total')).toHaveText('6');
    expect(listUrls.at(-1)).toBe('?limit=20&eventType=customer.created');

    // All event types sends no eventType and shows every row again.
    await page.locator('#type-filter').selectOption('');
    await expect(rows(page)).toHaveCount(6);
    expect(listUrls.at(-1)).toBe('?limit=20');
  });

  test('AC-2: Older page loads the 5 oldest events through the cursor and then hides', async ({ page }) => {
    const sent = await stack.deliverAll(Array.from({ length: 25 }, () => 'product.created' as const));
    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(20);
    await expect(page.locator('#older-page')).toBeVisible();

    await page.locator('#older-page').click();

    await expect(rows(page)).toHaveCount(5);
    expect(await rowIds(page)).toEqual(
      sent
        .slice(0, 5)
        .reverse()
        .map((event) => event.svixId),
    );
    await expect(page.locator('#older-page')).toBeHidden();
  });

  test('AC-2: Older page keeps the selected event type', async ({ page }) => {
    const types = Array.from({ length: 25 }, () => 'customer.created' as const);
    const sent = await stack.deliverAll([...types, 'product.created']);
    await stack.openSite(page);
    await page.locator('#type-filter').selectOption('customer.created');
    await expect(rows(page).first()).toHaveAttribute('data-webhook-id', sent[24]?.svixId ?? '');
    await expect(page.locator('#older-page')).toBeVisible();

    const older = page.waitForRequest((request) => new URL(request.url()).searchParams.has('cursor'));
    await page.locator('#older-page').click();
    expect(new URL((await older).url()).searchParams.get('eventType')).toBe('customer.created');

    await expect(rows(page)).toHaveCount(5);
    await expect(rows(page).locator('td[data-column="type"]')).toHaveText(Array(5).fill('customer.created'));
    await expect(page.locator('#older-page')).toBeHidden();
  });

  test('AC-3: Open shows the webhook id and its data as indented JSON', async ({ page }) => {
    const [event] = await stack.deliverAll(['product.created']);
    if (event === undefined) throw new Error('no event sent');
    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('#detail')).toBeHidden();

    const detailCall = page.waitForRequest(
      (request) => request.url() === `${BFF_ORIGIN}/v1/webhooks/${encodeURIComponent(event.svixId)}`,
    );
    await rows(page).first().locator('button[data-testid="open-webhook"]').click();
    await detailCall;

    await expect(page.locator('#detail')).toBeVisible();
    await expect(page.locator('#detail-id')).toHaveText(event.svixId);
    const shown = await page.locator('pre#detail-data').textContent();
    expect(shown).toBe(JSON.stringify(event.data, null, 2));
    expect(JSON.parse(shown ?? '')).toEqual((JSON.parse(event.body) as { data: unknown }).data);
  });
});
