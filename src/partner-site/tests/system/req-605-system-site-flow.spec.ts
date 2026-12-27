import { expect, test, type Page } from '@playwright/test';
import {
  BFF_ORIGIN,
  buildEvent,
  p95,
  rowIds,
  rows,
  SITE_ORIGIN,
  SiteStack,
  waitForRowCount,
  type SentEvent,
} from './support.js';

const stack = new SiteStack();

const MARKUP = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';

/** Counts the summary and list calls the page makes to the BFF. */
function countBffCalls(page: Page): { summary: number; list: number; reset: () => void } {
  const counts = {
    summary: 0,
    list: 0,
    reset() {
      counts.summary = 0;
      counts.list = 0;
    },
  };
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== BFF_ORIGIN) return;
    if (url.pathname === '/v1/summary') counts.summary += 1;
    if (url.pathname === '/v1/webhooks') counts.list += 1;
  });
  return counts;
}

test.describe('req-605-system-site-flow: the page against a real receiver and BFF in Chromium', () => {
  test.beforeEach(async () => {
    await stack.fresh();
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('AC-1: three signed deliveries show newest first, with the sign-in token, no cookie, and one call of each kind', async ({
    page,
  }) => {
    const sent = await stack.deliverAll(['product.created', 'customer.created', 'order.status-changed']);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    const bffHeaders: Promise<Record<string, string>>[] = [];
    const siteReplies: Promise<string>[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).origin === BFF_ORIGIN) bffHeaders.push(request.allHeaders());
    });
    page.on('response', (response) => {
      if (new URL(response.url()).origin !== SITE_ORIGIN) return;
      siteReplies.push(
        Promise.all([response.allHeaders(), response.text()]).then(([headers, body]) => `${JSON.stringify(headers)}\n${body}`),
      );
    });
    const calls = countBffCalls(page);

    await stack.openSite(page);

    await expect(rows(page)).toHaveCount(3);
    await expect(page.locator('#summary-total')).toHaveText('3');
    expect(await rowIds(page)).toEqual(sent.map((event) => event.svixId).reverse());
    await expect(rows(page).locator('td[data-column="type"]')).toHaveText([
      'order.status-changed',
      'customer.created',
      'product.created',
    ]);

    expect(calls.summary).toBe(1);
    expect(calls.list).toBe(1);
    const headers = await Promise.all(bffHeaders);
    expect(headers).toHaveLength(2);
    for (const header of headers) {
      expect(header['authorization']).toBe(`Bearer ${stack.signInToken}`);
      expect(Object.keys(header)).not.toContain('cookie');
    }
    const replies = await Promise.all(siteReplies);
    expect(replies.length).toBeGreaterThanOrEqual(3);
    for (const reply of replies) {
      for (const secret of stack.secrets) expect(reply).not.toContain(secret);
    }
    // The page keeps no data between loads.
    expect(
      await page.evaluate(() => ({
        cookie: document.cookie,
        local: window.localStorage.length,
        session: window.sessionStorage.length,
      })),
    ).toEqual({ cookie: '', local: 0, session: 0 });
    expect(errors).toEqual([]);
  });

  test('AC-2: markup in a name shows as literal text and never runs', async ({ page }) => {
    const customer = buildEvent('customer.created', MARKUP);
    const product = buildEvent('product.created', MARKUP);
    await stack.deliver(customer);
    await stack.deliver(product);
    const policyFaults: string[] = [];
    page.on('console', (message) => {
      if (/Content[- ]Security[- ]Policy/i.test(message.text())) policyFaults.push(message.text());
    });
    await page.addInitScript(() => {
      const faults: string[] = [];
      (window as unknown as { __policyFaults: string[] }).__policyFaults = faults;
      document.addEventListener('securitypolicyviolation', (event) => faults.push(event.violatedDirective));
    });

    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(2);

    for (const event of [customer, product] as SentEvent[]) {
      await page.locator(`tr[data-webhook-id="${event.svixId}"] button[data-testid="open-webhook"]`).click();
      await expect(page.locator('#detail-id')).toHaveText(event.svixId);
      await expect(page.locator('pre#detail-data')).toHaveText(JSON.stringify(event.data, null, 2));
      await expect(page.locator('pre#detail-data')).toContainText('<img src=x onerror=');
      await expect(page.locator('pre#detail-data')).toContainText('<script>window.__xss=2</script>');
    }

    await expect(page.locator('img')).toHaveCount(0);
    expect(await page.locator('#detail-data *').count()).toBe(0);
    expect(await page.evaluate(() => [...document.scripts].map((script) => script.src))).toEqual([
      `${SITE_ORIGIN}/app.js`,
    ]);
    expect(await page.evaluate(() => typeof (window as unknown as { __xss?: unknown }).__xss)).toBe('undefined');
    expect(await page.evaluate(() => (window as unknown as { __policyFaults: string[] }).__policyFaults)).toEqual([]);
    expect(policyFaults).toEqual([]);
  });

  test('AC-3: the page loads to 20 rows with a p95 under 1 s over 20 loads of 1000 stored events', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const types = ['product.created', 'customer.created', 'order.created', 'order.status-changed'] as const;
    for (let batch = 0; batch < 1000; batch += 50) {
      await Promise.all(
        Array.from({ length: 50 }, (_, i) => stack.deliver(buildEvent(types[(batch + i) % types.length] ?? 'product.created'))),
      );
    }
    const calls = countBffCalls(page);

    const samples: number[] = [];
    for (let load = 0; load < 20; load += 1) {
      calls.reset();
      const start = performance.now();
      await stack.openSite(page);
      await waitForRowCount(page, 20);
      samples.push(performance.now() - start);
      await expect(page.locator('#summary-total')).toHaveText('1000');
      expect(calls.summary, `summary calls on load ${load + 1}`).toBe(1);
      expect(calls.list, `list calls on load ${load + 1}`).toBe(1);
    }

    const measured = p95(samples);
    console.log(`page load p95: ${Math.round(measured)} ms over ${samples.length} loads`);
    expect(samples).toHaveLength(20);
    expect(measured).toBeLessThan(1000);
  });
});
