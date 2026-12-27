import { expect, test, type Page } from '@playwright/test';
import { BFF_ORIGIN, EMPTY, LOADING, rows, SiteStack, UNREACHABLE } from './support.js';

const stack = new SiteStack();

/** The error state: the message, and no rows, summary, detail, or older page. */
async function expectErrorState(page: Page): Promise<void> {
  await expect(page.locator('#status')).toHaveText(UNREACHABLE);
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#summary-total')).toHaveText('');
  await expect(page.locator('#summary-last-received')).toHaveText('');
  await expect(page.locator('#summary-counts li')).toHaveCount(0);
  await expect(page.locator('#detail')).toBeHidden();
  await expect(page.locator('#detail-data')).toHaveText('');
  await expect(page.locator('#older-page')).toBeHidden();
}

/** Opens the page with rows, the summary, the detail, and Older page on show. */
async function openWithRows(page: Page): Promise<void> {
  await stack.deliverAll(Array.from({ length: 21 }, () => 'customer.created' as const));
  await stack.openSite(page);
  await expect(rows(page)).toHaveCount(20);
  await expect(page.locator('#summary-total')).toHaveText('21');
  await expect(page.locator('#older-page')).toBeVisible();
  await rows(page).first().locator('button[data-testid="open-webhook"]').click();
  await expect(page.locator('#detail')).toBeVisible();
}

test.describe('req-604-empty-and-error-states: loading, empty, and error messages', () => {
  test.beforeEach(async () => {
    await stack.fresh();
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('AC-1: an empty store shows No webhooks yet., no row, a total of 0, and Never', async ({ page }) => {
    await stack.openSite(page);

    await expect(page.locator('#status')).toHaveText(EMPTY);
    await expect(rows(page)).toHaveCount(0);
    await expect(page.locator('#summary-total')).toHaveText('0');
    await expect(page.locator('#summary-last-received')).toHaveText('Never');
    await expect(page.locator('#summary-counts li')).toHaveCount(0);
    await expect(page.locator('#older-page')).toBeHidden();
  });

  test('AC-1: an empty filtered list shows the same message', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('#status')).toHaveText('');

    await page.locator('#type-filter').selectOption('order.created');

    await expect(page.locator('#status')).toHaveText(EMPTY);
    await expect(rows(page)).toHaveCount(0);
    await expect(page.locator('#summary-total')).toHaveText('1');
  });

  test('AC-2: a BFF 502 and a stopped BFF both show the error and clear the page', async ({ page }) => {
    await openWithRows(page);

    await stack.stopReceiver();
    expect((await fetch(`${BFF_ORIGIN}/v1/summary`, { headers: { authorization: `Bearer ${stack.signInToken}` } })).status).toBe(502);
    await page.locator('#refresh').click();
    await expectErrorState(page);

    // The same holds when the BFF itself stops.
    await stack.fresh();
    await openWithRows(page);

    await stack.stopBff();
    await page.locator('#refresh').click();
    await expectErrorState(page);
  });

  test('AC-3: the status shows Loading webhooks. while the list call is held, and a later success clears an error', async ({
    page,
  }) => {
    await stack.deliverAll(['product.created', 'order.created']);
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = 0;
    await page.route(
      (url) => url.origin === BFF_ORIGIN && url.pathname === '/v1/webhooks',
      async (route) => {
        held += 1;
        if (held === 1) await released;
        await route.continue();
      },
    );

    await stack.openSite(page);
    await expect.poll(() => held).toBe(1);
    await expect(page.locator('#status')).toHaveText(LOADING);
    await expect(rows(page)).toHaveCount(0);

    release();
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#status')).toHaveText('');

    // After an error, a Refresh against a working BFF shows the list and clears the message.
    await stack.stopBff();
    await page.locator('#refresh').click();
    await expect(page.locator('#status')).toHaveText(UNREACHABLE);
    await expect(rows(page)).toHaveCount(0);

    await stack.startBff();
    await page.locator('#refresh').click();
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#status')).toHaveText('');
    await expect(page.locator('#summary-total')).toHaveText('2');
  });
});
