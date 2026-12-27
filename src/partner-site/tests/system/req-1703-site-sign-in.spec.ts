import { chromium, expect, test, type Page } from '@playwright/test';
import { BFF_ORIGIN, RECEIVER_ORIGIN, rows, signIn, SITE_ORIGIN, SiteStack } from './support.js';

const WRONG = 'The sign-in token is not right.';
const PARTS = ['#summary', '#webhooks', '#detail', '#sign-out'];

const stack = new SiteStack();

/** Only the sign-in form is on show, and the hidden parts hold no partner data. */
async function expectSignedOut(page: Page): Promise<void> {
  await expect(page.getByLabel('Sign-in token')).toBeVisible();
  await expect(page.getByLabel('Sign-in token')).toHaveValue('');
  for (const part of PARTS) await expect(page.locator(part)).toBeHidden();
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#summary-total')).toHaveText('');
  await expect(page.locator('#detail-data')).toHaveText('');
}

test.describe('req-1703-site-sign-in: the site shows partner data only between a sign-in and a sign-out', () => {
  test.beforeEach(async () => {
    // A new BFF starts with no counted failure.
    await stack.stopBff();
    await stack.fresh();
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('AC-1: the form comes first, then the data, then the form alone after Sign out', async ({ page }) => {
    await stack.deliverAll(['product.created', 'order.created']);
    const bffCalls: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).origin === BFF_ORIGIN) bffCalls.push(request.url());
    });

    await page.goto('/');
    await expectSignedOut(page);
    expect(bffCalls).toEqual([]);

    await signIn(page, ` ${stack.signInToken} `);
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#summary-total')).toHaveText('2');
    await expect(page.locator('#sign-in')).toBeHidden();
    await page.locator('#type-filter').selectOption('order.created');
    await expect(rows(page)).toHaveCount(1);
    await rows(page).first().getByRole('button').click();
    await expect(page.locator('#detail')).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expectSignedOut(page);
    await expect(page.locator('#status')).toHaveText('Signed out.');

    // The same page can sign in again, and starts with no filter.
    await signIn(page, stack.signInToken);
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#detail')).toBeHidden();

    // A reload keeps no token.
    await page.reload();
    await expectSignedOut(page);
  });

  test('AC-1: replies that arrive after Sign out show nothing', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = 0;
    let answered = 0;
    await page.route(
      (url) => url.origin === BFF_ORIGIN,
      async (route) => {
        held += 1;
        await released;
        await route.continue();
      },
    );
    page.on('response', (response) => {
      if (new URL(response.url()).origin === BFF_ORIGIN) answered += 1;
    });

    await stack.openSite(page);
    await expect.poll(() => held).toBe(2);
    await page.getByRole('button', { name: 'Sign out' }).click();
    release();
    await expect.poll(() => answered).toBe(2);
    await page.waitForTimeout(200);

    await expectSignedOut(page);
    await expect(page.locator('#status')).toHaveText('Signed out.');
  });

  test('AC-2: a wrong token shows the form and a message, and the right token then works', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    await page.goto('/');
    for (const token of ['wrong-token', 'wrong tok\u00e9n']) {
      await signIn(page, token);
      await expect(page.locator('#status')).toHaveText(WRONG);
      await expectSignedOut(page);
    }

    await signIn(page, stack.signInToken);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator('#status')).toHaveText('');
  });

  test('AC-2: a token that stops working brings the form back and clears the data', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(1);

    await page.route(
      (url) => url.origin === BFF_ORIGIN,
      (route) => route.fulfill({ status: 401, headers: { 'access-control-allow-origin': SITE_ORIGIN }, body: '{}' }),
    );
    await page.locator('#refresh').click();

    await expect(page.locator('#status')).toHaveText(WRONG);
    await expectSignedOut(page);
  });

  test('AC-2: too many wrong tokens show the wait, even for the right token', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    for (let i = 0; i < 20; i += 1) {
      const reply = await fetch(`${BFF_ORIGIN}/v1/summary`, { headers: { authorization: `Bearer wrong-${i}` } });
      expect(reply.status).toBe(401);
    }

    await stack.openSite(page);

    await expect(page.locator('#status')).toHaveText(/^Too many tries\. Wait \d+ seconds, then refresh\.$/);
    await expect(rows(page)).toHaveCount(0);
  });

  test('AC-2: a page on another site cannot lock the user out with calls that hold no token', async ({ page, context }) => {
    await stack.deliverAll(['product.created']);
    const hostile = await context.newPage();
    await hostile.goto(`${RECEIVER_ORIGIN}/health`);
    const sent = await hostile.evaluate(async (targets) => {
      const calls = targets.flatMap((url) => Array.from({ length: 40 }, () => fetch(url, { mode: 'no-cors' })));
      return (await Promise.allSettled(calls)).length;
    }, [`${BFF_ORIGIN}/v1/summary`, `${RECEIVER_ORIGIN}/v1/events`]);
    expect(sent).toBe(80);

    await stack.openSite(page);

    await expect(rows(page)).toHaveCount(1);
  });

  test('AC-3: the page, its address, and browser storage hold no token', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    const urls: string[] = [];
    page.on('request', (request) => urls.push(request.url()));
    await stack.openSite(page);
    await expect(rows(page)).toHaveCount(1);

    const held = await page.evaluate(() => ({
      address: location.href,
      markup: document.documentElement.outerHTML,
      fields: [...document.querySelectorAll('input')].map((input) => input.value),
      cookie: document.cookie,
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
      history: JSON.stringify(history.state),
    }));
    expect(JSON.stringify(held)).not.toContain(stack.signInToken);
    expect(urls.join('\n')).not.toContain(stack.signInToken);
  });

  test('AC-3: a page on another origin gets no data, even with the right token', async ({ page }) => {
    await stack.deliverAll(['product.created']);
    // localhost is another origin than 127.0.0.1, so the BFF gives it no permission.
    await page.goto(SITE_ORIGIN.replace('127.0.0.1', 'localhost'));
    await signIn(page, stack.signInToken);

    await expect(page.locator('#status')).toHaveText('The webhook service is not reachable.');
    await expect(rows(page)).toHaveCount(0);
  });

  test('REQ-1702 AC-1: a page whose own host name points at the BFF gets 421', async () => {
    // The rule makes this browser do what DNS rebinding does: evil.test resolves to loopback.
    const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP evil.test 127.0.0.1'] });
    try {
      const page = await browser.newPage();
      // /health answers any host, so the page has the origin http://evil.test:3400.
      expect((await page.goto('http://evil.test:3400/health'))?.status()).toBe(200);
      const read = await page.evaluate(async (token) => {
        const reply = await fetch('/v1/summary', { headers: { authorization: `Bearer ${token}` } });
        return { status: reply.status, body: await reply.text() };
      }, stack.signInToken);
      expect(read.status).toBe(421);
      expect(read.body).not.toContain('total');
    } finally {
      await browser.close();
    }
  });
});
