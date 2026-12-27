import { expect, test } from '@playwright/test';
import { bffList, rowIds, rows, SiteStack } from './support.js';

const stack = new SiteStack();

test.describe('req-602-summary-and-list: the summary and the newest webhooks first', () => {
  test.beforeEach(async () => {
    await stack.fresh();
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('AC-1: the summary shows the total, a count per event type, and the newest receipt time', async ({ page }) => {
    await stack.deliverAll(['product.created', 'order.status-changed', 'product.created']);
    const newest = (await bffList(stack.signInToken, 'limit=1')).data[0];

    await stack.openSite(page);

    await expect(page.locator('#summary-total')).toHaveText('3');
    const counts = page.locator('#summary-counts li[data-event-type]');
    await expect(counts).toHaveCount(2);
    await expect(counts.and(page.locator('[data-event-type="product.created"]'))).toHaveText('product.created: 2');
    await expect(counts.and(page.locator('[data-event-type="order.status-changed"]'))).toHaveText(
      'order.status-changed: 1',
    );
    expect(newest).toBeDefined();
    await expect(page.locator('#summary-last-received')).toHaveText(newest?.receivedAt ?? '');
  });

  test('AC-2: the table shows 20 rows, newest first, with type, resource, action, subject, and receipt time', async ({
    page,
  }) => {
    const types = ['product.created', 'customer.created', 'order.created', 'order.status-changed'] as const;
    const sent = await stack.deliverAll(Array.from({ length: 25 }, (_, i) => types[i % types.length] ?? 'product.created'));
    const expected = sent.slice(5).reverse();
    const views = (await bffList(stack.signInToken)).data;

    await stack.openSite(page);

    await expect(rows(page)).toHaveCount(20);
    expect(await rowIds(page)).toEqual(expected.map((event) => event.svixId));
    for (const [index, event] of expected.entries()) {
      const row = rows(page).nth(index);
      const [resource, action] = event.type.split('.');
      await expect(row.locator('td[data-column="type"]')).toHaveText(event.type);
      await expect(row.locator('td[data-column="resource"]')).toHaveText(resource ?? '');
      await expect(row.locator('td[data-column="action"]')).toHaveText(action ?? '');
      await expect(row.locator('td[data-column="subject"]')).toHaveText(event.subjectId);
      await expect(row.locator('td[data-column="received"]')).toHaveText(views[index]?.receivedAt ?? 'missing');
    }
    const received = await rows(page)
      .locator('td[data-column="received"]')
      .evaluateAll((cells) => cells.map((cell) => cell.textContent ?? ''));
    expect(received).toEqual([...received].sort().reverse());
  });

  test('AC-3: Refresh reads the summary and the first page again and keeps the selected type', async ({ page }) => {
    await stack.deliverAll(['product.created', 'customer.created']);
    await stack.openSite(page);
    await expect(page.locator('#summary-total')).toHaveText('2');
    await expect(rows(page)).toHaveCount(2);

    const [added] = await stack.deliverAll(['customer.created']);
    await page.locator('#refresh').click();

    await expect(page.locator('#summary-total')).toHaveText('3');
    await expect(rows(page)).toHaveCount(3);
    expect((await rowIds(page))[0]).toBe(added?.svixId);

    // The selected event type stays on a refresh.
    await page.locator('#type-filter').selectOption('product.created');
    await expect(rows(page)).toHaveCount(1);
    const [product] = await stack.deliverAll(['product.created']);
    await page.locator('#refresh').click();
    await expect(page.locator('#summary-total')).toHaveText('4');
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#type-filter')).toHaveValue('product.created');
    expect((await rowIds(page))[0]).toBe(product?.svixId);
    await expect(rows(page).locator('td[data-column="type"]')).toHaveText(['product.created', 'product.created']);
  });
});
