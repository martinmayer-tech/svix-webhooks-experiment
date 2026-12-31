// REGRESSION-CANDIDATE: covers the whole chain from portal registration to the site page, tagged for human review
import { randomBytes } from 'node:crypto';
import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import { expect, test, type Page } from '@playwright/test';
import {
  API_KEY_HEADER,
  AUTH_LABELS,
  BASIC_USERNAME,
  DUMMY_AWS,
  EndToEndStack,
  PATHS,
  PORTS,
  SecretScan,
  callJson,
  childEnv,
  coreApiUrl,
  endpointUrlOf,
  localUrl,
  p95,
  readTokenOf,
  signInHeaderOf,
  signInTokenOf,
  required,
  subjectIdOf,
  waitFor,
  type Webhook,
} from './support.js';

/** One `core-api` write and the event it should emit. */
interface Write {
  type: string;
  subjectId: string;
}

interface Order {
  id: string;
  customerId: string;
  status: string;
  lines: unknown[];
  total: unknown;
}

const FLOW_WAIT_MS = 30_000;
const TIMED_WRITES = 20;
const FLOW_P95_LIMIT_MS = 5_000;
const SITE_BFF_PORT = 3821;

test.describe.configure({ mode: 'serial' });

test.describe('end-to-end full flow on one stack', () => {
  const stack = new EndToEndStack();
  const scan = new SecretScan();
  const writes: Write[] = [];
  let order: Order | undefined;

  /** One authorised `core-api` write. It records the write and the event it should emit. */
  const coreApi = async <T extends { id: string }>(
    method: string,
    path: string,
    status: number,
    event: { type: string; subjectId?: string },
    body?: unknown,
  ): Promise<T> => {
    const reply = await callJson<T>(coreApiUrl(path), {
      method,
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      ...(body === undefined ? {} : { body }),
    });
    expect(reply.status, `${method} ${path}`).toBe(status);
    const subjectId = event.subjectId ?? reply.body.id;
    writes.push({ type: event.type, subjectId });
    return reply.body;
  };

  /** Reads one BFF list and scans its reply body for the run's secrets. */
  const readBff = async (port: number): Promise<Webhook[]> => {
    const reply = await callJson<{ data: Webhook[] }>(`${localUrl(port)}/v1/webhooks?limit=100`, {
      headers: signInHeaderOf(port),
    });
    scan.scan(`BFF ${port} reply`, reply.raw);
    expect(reply.status, `BFF ${port}`).toBe(200);
    return reply.body.data;
  };

  const scanPage = async (source: string, page: Page) => {
    scan.scan(`${source} markup`, await page.content());
    scan.scan(`${source} text`, await page.locator('body').innerText());
  };

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    const basicPassword = required('E2E_TEST_BASIC_PASSWORD');
    scan.add(
      required('E2E_TEST_CORE_API_KEY'),
      required('E2E_TEST_OPERATOR_TOKEN'),
      required('E2E_TEST_SVIX_TOKEN'),
      required('SVIX_JWT_SECRET'),
      required('E2E_TEST_BEARER_TOKEN'),
      required('E2E_TEST_API_KEY'),
      basicPassword,
      Buffer.from(`${BASIC_USERNAME}:${basicPassword}`).toString('base64'),
      ...PATHS.map(readTokenOf),
      ...PATHS.map(signInTokenOf),
    );
    // `startCore` fails unless the portal answers 201 to the partner create.
    const partner = await stack.startCore();
    scan.add(partner.token, partner.apiKey);
  });

  // `stop` runs each step even when an earlier one fails, so no process or Svix application outlives the run.
  test.afterAll(async () => {
    await stack.stop();
  });

  test.describe('req-901-full-flow: portal registration leads to every event in the site', () => {
    test('req-901-full-flow NFR-004: a child environment holds the dummy AWS pair and no runner AWS_ value', () => {
      const runner = {
        PATH: '/usr/bin',
        HOME: '/home/runner',
        AWS_SESSION_TOKEN: 'runner-session',
        OTEL_SERVICE_NAME: 'runner',
        E2E_TEST_X: 'run',
        GH_TOKEN: 'runner-gh',
        NODE_OPTIONS: '--require /tmp/x.js',
      };
      const built = childEnv(runner, { PORT: '3800' });
      // Only allowlisted runner keys pass, so no token or loader option of the runner reaches a child.
      expect(built).toEqual({ PATH: '/usr/bin', HOME: '/home/runner', ...DUMMY_AWS, HOST: '127.0.0.1', PORT: '3800' });

      // The live check reads key names only, and compares values to the dummy pair alone.
      const live = childEnv(process.env, {});
      const awsKeys = Object.keys(live).filter((key) => key.startsWith('AWS_'));
      expect(awsKeys.sort()).toEqual(Object.keys(DUMMY_AWS).sort());
      expect(live['AWS_ACCESS_KEY_ID']).toBe('test');
      expect(live['AWS_SECRET_ACCESS_KEY']).toBe('test');
      expect(Object.keys(live).filter((key) => /^(OTEL_|TRACE_|E2E_)/.test(key) || key === 'SVIX_JWT_SECRET')).toEqual([]);
    });

    test('req-901-full-flow AC-1: four endpoints from the portal page', async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));

      await stack.signIn(page);
      await expect(page.locator('#endpoints')).toContainText('No endpoints yet.');

      const endpointItems = page.locator('#endpoints li[data-endpoint-id]');
      for (const [index, path] of PATHS.entries()) {
        await page.getByLabel('Endpoint URL').fill(endpointUrlOf(path));
        await page.locator('#auth-type').selectOption(path.authType);
        if (path.authType === 'bearer') await page.locator('#bearer-token').fill(required('E2E_TEST_BEARER_TOKEN'));
        if (path.authType === 'apiKey') {
          await page.locator('#header-name').fill(API_KEY_HEADER);
          await page.locator('#api-key').fill(required('E2E_TEST_API_KEY'));
        }
        if (path.authType === 'basic') {
          await page.locator('#username').fill(BASIC_USERNAME);
          await page.locator('#password').fill(required('E2E_TEST_BASIC_PASSWORD'));
        }
        await page.getByRole('button', { name: 'Register' }).click();
        await expect(endpointItems).toHaveCount(index + 1);
        await expect(page.locator('#message')).toHaveText('Endpoint registered.');
        await expect(page.locator('#endpoints')).toContainText(`${endpointUrlOf(path)} (${AUTH_LABELS[path.authType]}`);
        await scanPage(`portal page after endpoint ${index + 1}`, page);
      }
      expect(errors).toEqual([]);

      // `listEndpoints` and `readSigningSecrets` fail unless the portal answers 200 to each read.
      const listed = await stack.listEndpoints();
      expect(listed).toHaveLength(PATHS.length);
      for (const path of PATHS) {
        const endpoint = listed.find((candidate) => candidate.url === endpointUrlOf(path));
        expect(endpoint?.auth.type, endpointUrlOf(path)).toBe(path.authType);
      }
      for (const key of (await stack.readSigningSecrets()).values()) scan.add(key, key.slice('whsec_'.length));

      await stack.startPartnerPaths({ siteBffPort: SITE_BFF_PORT });
      await stack.startSite(SITE_BFF_PORT);
    });

    test('req-901-full-flow AC-2: every type at every receiver', async () => {
      test.setTimeout(90_000);
      const category = await coreApi<{ id: string }>('POST', '/api/v1/categories', 201, { type: 'category.created' }, {
        name: 'Proof category',
        slug: `proof-${randomBytes(4).toString('hex')}`,
      });
      await coreApi('PATCH', `/api/v1/categories/${category.id}`, 200, { type: 'category.updated' }, { name: 'Proof category two' });
      const product = await coreApi<{ id: string }>('POST', '/api/v1/products', 201, { type: 'product.created' }, {
        name: 'Proof product',
        price: { amount: 1250, currency: 'GBP' },
        categoryId: category.id,
      });
      await coreApi('PATCH', `/api/v1/products/${product.id}`, 200, { type: 'product.updated' }, {
        price: { amount: 1300, currency: 'GBP' },
      });
      const customer = await coreApi<{ id: string }>('POST', '/api/v1/customers', 201, { type: 'customer.created' }, {
        partnerId: stack.partner?.id,
        name: 'Proof customer',
        email: `proof-${randomBytes(4).toString('hex')}@example.test`,
      });
      await coreApi('PATCH', `/api/v1/customers/${customer.id}`, 200, { type: 'customer.updated' }, { name: 'Proof customer two' });
      order = await coreApi<Order>('POST', '/api/v1/orders', 201, { type: 'order.created' }, {
        customerId: customer.id,
        lines: [{ productId: product.id, quantity: 2 }],
      });
      await coreApi('PATCH', `/api/v1/orders/${order.id}/status`, 200, { type: 'order.status-changed' }, { status: 'paid' });
      await coreApi('DELETE', `/api/v1/products/${product.id}`, 204, { type: 'product.deleted', subjectId: product.id });
      await coreApi('DELETE', `/api/v1/categories/${category.id}`, 204, { type: 'category.deleted', subjectId: category.id });
      // ADR-0008 refuses to delete a customer that an order references, so a second customer is deleted.
      const spare = await coreApi<{ id: string }>('POST', '/api/v1/customers', 201, { type: 'customer.created' }, {
        partnerId: stack.partner?.id,
        name: 'Spare customer',
        email: `spare-${randomBytes(4).toString('hex')}@example.test`,
      });
      await coreApi('DELETE', `/api/v1/customers/${spare.id}`, 204, { type: 'customer.deleted', subjectId: spare.id });
      expect(writes).toHaveLength(12);
      expect(new Set(writes.map((write) => write.type))).toEqual(new Set(EVENT_TYPES));

      const published = (write: Write) =>
        stack.fakeAws?.published.find((event) => event.type === write.type && subjectIdOf(event) === write.subjectId);
      await waitFor(async () => writes.every((write) => published(write) !== undefined), FLOW_WAIT_MS, 'core-api publishes 12 events');

      for (const path of PATHS) {
        let listed: Webhook[] = [];
        await waitFor(
          async () => {
            listed = await readBff(path.bffPort);
            return listed.length >= writes.length;
          },
          FLOW_WAIT_MS,
          `BFF ${path.bffPort} lists 12 events`,
        );
        expect(listed, `BFF ${path.bffPort}`).toHaveLength(12);
        expect(new Set(listed.map((webhook) => webhook.eventType)), `BFF ${path.bffPort}`).toEqual(new Set(EVENT_TYPES));
        for (const write of writes) {
          const match = listed.find((webhook) => webhook.eventType === write.type && webhook.subjectId === write.subjectId);
          expect(match?.eventId, `BFF ${path.bffPort} ${write.type}`).toBe(published(write)?.id);
        }
      }
    });

    test('req-901-full-flow AC-3: the site shows the chain', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(localUrl(PORTS.site));
      const sitePath = PATHS.find((path) => path.bffPort === SITE_BFF_PORT);
      if (sitePath === undefined) throw new Error('No partner path feeds the site.');
      await page.getByLabel('Sign-in token').fill(signInTokenOf(sitePath));
      await page.getByRole('button', { name: 'Sign in' }).click();
      const rows = page.locator('#webhook-rows tr[data-testid="webhook-row"]');
      await expect(rows).toHaveCount(12);
      const types = await rows.locator('td[data-column="type"]').allInnerTexts();
      expect(new Set(types)).toEqual(new Set(EVENT_TYPES));

      const orderRow = rows.filter({ has: page.locator('td[data-column="type"]', { hasText: /^order\.created$/ }) });
      await orderRow.locator('button[data-testid="open-webhook"]').click();
      await expect(page.locator('#detail')).toBeVisible();
      const detail = JSON.parse(await page.locator('pre#detail-data').innerText()) as Order;
      expect({
        id: detail.id,
        customerId: detail.customerId,
        status: detail.status,
        lines: detail.lines,
        total: detail.total,
      }).toEqual({
        id: order?.id,
        customerId: order?.customerId,
        status: order?.status,
        lines: order?.lines,
        total: order?.total,
      });
      await scanPage('site page', page);
      expect(errors).toEqual([]);
    });
  });

  test.describe('req-903-flow-timing: flow time and the secret scan on the same stack', () => {
    test('req-903-flow-timing AC-1: flow time p95 under 5 s over 20 writes', async () => {
      test.setTimeout(120_000);
      const samples = new Map<number, number[]>(PATHS.map((path) => [path.bffPort, []]));
      for (let index = 0; index < TIMED_WRITES; index += 1) {
        const reply = await callJson<{ id: string }>(coreApiUrl('/api/v1/products'), {
          method: 'POST',
          headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
          body: { name: `Timed product ${index + 1}`, price: { amount: 500 + index, currency: 'GBP' } },
        });
        const replyEndedAt = Date.now();
        expect(reply.status).toBe(201);
        await Promise.all(
          PATHS.map(async (path) => {
            await waitFor(
              async () => {
                const listed = await readBff(path.bffPort);
                const seenAt = Date.now();
                const found = listed.some(
                  (webhook) => webhook.eventType === 'product.created' && webhook.subjectId === reply.body.id,
                );
                if (found) samples.get(path.bffPort)?.push(seenAt - replyEndedAt);
                return found;
              },
              FLOW_WAIT_MS,
              `BFF ${path.bffPort} lists timed write ${index + 1}`,
            );
          }),
        );
      }

      const all = [...samples.values()].flat();
      expect(all).toHaveLength(TIMED_WRITES * PATHS.length);
      console.log(`req-903 flow time p95: ${p95(all)} ms over ${all.length} samples`);
      for (const [port, values] of samples) {
        console.log(`req-903 BFF ${port}: p95 ${p95(values)} ms, largest ${Math.max(...values)} ms`);
      }
      expect(p95(all)).toBeLessThan(FLOW_P95_LIMIT_MS);
      for (const [port, values] of samples) expect(p95(values), `BFF ${port}`).toBeLessThan(FLOW_P95_LIMIT_MS);
    });

    test('req-903-flow-timing AC-2: no secret in a page, reply, or log', () => {
      // Four signing secrets, each with and without its prefix, join the 16 start values, the partner token, and the partner key.
      expect(scan.size).toBe(26);
      expect(stack.services).toHaveLength(12);
      for (const service of stack.services) scan.scan(`${service.name} log`, service.output());
      expect([...scan.findings]).toEqual([]);
    });
  });
});
