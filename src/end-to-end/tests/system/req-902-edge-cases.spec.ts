// REGRESSION-CANDIDATE: covers fault isolation across the whole chain, tagged for human review
import { expect, test } from '@playwright/test';
import {
  API_KEY_HEADER,
  AUTH_LABELS,
  BASIC_USERNAME,
  EndToEndStack,
  PATHS,
  callJson,
  coreApiUrl,
  endpointUrlOf,
  localUrl,
  required,
  subjectIdOf,
  waitFor,
  type AuthType,
  type PartnerPath,
  type Webhook,
  signInHeaderOf,
} from './support.js';

/** The REQ-903 flow time target, from the `core-api` reply to the BFF read that lists the event. */
const FLOW_LIMIT_MS = 5_000;
/** How long the deleted endpoint's BFF must stay without the sentinel after the others have it. */
const QUIET_MS = 5_000;
const START_WAIT_MS = 30_000;

const pathOf = (authType: AuthType): PartnerPath => {
  const path = PATHS.find((candidate) => candidate.authType === authType);
  if (path === undefined) throw new Error(`No path for ${authType}.`);
  return path;
};

/** One event `core-api` emitted, with its id from fake AWS. */
interface Emitted {
  eventId: string;
  subjectId: string;
}

test.describe.configure({ mode: 'serial' });

test.describe('req-902-edge-cases: each fault leaves the other paths unchanged', () => {
  const stack = new EndToEndStack();
  /** The events each BFF should list so far, in write order. */
  const expected = new Map<number, Emitted[]>(PATHS.map((path) => [path.bffPort, []]));

  /** Reads one BFF list. Any status other than 200 fails the read. */
  const readBff = async (port: number): Promise<Webhook[]> => {
    const reply = await callJson<{ data: Webhook[] }>(`${localUrl(port)}/v1/webhooks?limit=100`, {
      headers: signInHeaderOf(port),
    });
    expect(reply.status, `BFF ${port}`).toBe(200);
    return reply.body.data;
  };

  /** A valid product create. It returns the event and the time the `core-api` reply ended. */
  const sentinelWrite = async (label: string): Promise<{ event: Emitted; repliedAt: number }> => {
    const reply = await callJson<{ id: string }>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      body: { name: `${label} product`, price: { amount: 700, currency: 'GBP' } },
    });
    const repliedAt = Date.now();
    expect(reply.status, label).toBe(201);
    let eventId: string | undefined;
    await waitFor(
      async () => {
        eventId = stack.fakeAws?.published.find(
          (event) => event.type === 'product.created' && subjectIdOf(event) === reply.body.id,
        )?.id;
        return eventId !== undefined;
      },
      START_WAIT_MS,
      `core-api publishes the ${label} event`,
    );
    return { event: { eventId: eventId ?? '', subjectId: reply.body.id }, repliedAt };
  };

  /** Waits until the BFF lists the event, and returns the time from the reply to that read. */
  const flowTime = async (port: number, event: Emitted, repliedAt: number, timeoutMs: number): Promise<number> => {
    let seenAt = 0;
    await waitFor(
      async () => {
        const listed = await readBff(port);
        seenAt = Date.now();
        return listed.some((webhook) => webhook.eventId === event.eventId);
      },
      timeoutMs,
      `BFF ${port} lists event ${event.subjectId}`,
    );
    return seenAt - repliedAt;
  };

  /** Each BFF must list exactly the events it should have so far, and nothing between them. */
  const expectExactly = async (port: number) => {
    const listed = await readBff(port);
    const want = expected.get(port) ?? [];
    expect(new Set(listed.map((webhook) => webhook.eventId)), `BFF ${port}`).toEqual(new Set(want.map((event) => event.eventId)));
    expect(listed, `BFF ${port}`).toHaveLength(want.length);
  };

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    await stack.startCore();

    // The four endpoints come from the portal page, as REQ-901 registers them.
    const page = await browser.newPage();
    await stack.signIn(page);
    await expect(page.locator('#endpoints')).toContainText('No endpoints yet.');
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
      await expect(page.locator('#endpoints li[data-endpoint-id]')).toHaveCount(index + 1);
      await expect(page.locator('#endpoints')).toContainText(`${endpointUrlOf(path)} (${AUTH_LABELS[path.authType]}`);
    }
    await page.close();
    await stack.readSigningSecrets();
    await stack.startPartnerPaths();

    // The warm-up write reaches every BFF before any fault.
    const warmUp = await sentinelWrite('Warm-up');
    for (const path of PATHS) {
      await flowTime(path.bffPort, warmUp.event, warmUp.repliedAt, START_WAIT_MS);
      expected.get(path.bffPort)?.push(warmUp.event);
    }
  });

  test.afterAll(async () => {
    await stack.stop();
  });

  test('req-902-edge-cases AC-1: a rejected write emits no event', async () => {
    const publishedBefore = stack.fakeAws?.published.length ?? 0;
    // `name` must be a string, and the validator does not coerce a body, so core-api answers 400.
    const rejected = await callJson<{ error?: { code?: string } }>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      body: { name: 123, price: { amount: 700, currency: 'GBP' } },
    });
    expect(rejected.status).toBe(400);

    const sentinel = await sentinelWrite('AC-1 sentinel');
    expect(stack.fakeAws?.published.length, 'core-api publishes the sentinel event alone').toBe(publishedBefore + 1);
    for (const path of PATHS) {
      await flowTime(path.bffPort, sentinel.event, sentinel.repliedAt, START_WAIT_MS);
      expected.get(path.bffPort)?.push(sentinel.event);
    }
    for (const path of PATHS) await expectExactly(path.bffPort);
  });

  test('req-902-edge-cases AC-2: a deleted endpoint gets no later event', async ({ page }) => {
    const deleted = pathOf('apiKey');
    await stack.signIn(page);
    await expect(page.locator('#endpoints li[data-endpoint-id]')).toHaveCount(PATHS.length);
    await page.getByRole('button', { name: `Delete ${endpointUrlOf(deleted)}` }).click();
    await expect(page.locator('#message')).toHaveText('Endpoint deleted.');
    await expect(page.locator('#endpoints li[data-endpoint-id]')).toHaveCount(PATHS.length - 1);
    const endpoints = await stack.listEndpoints();
    expect(endpoints).toHaveLength(PATHS.length - 1);
    expect(endpoints.map((endpoint) => endpoint.url)).not.toContain(endpointUrlOf(deleted));

    const sentinel = await sentinelWrite('AC-2 sentinel');
    const others = PATHS.filter((path) => path !== deleted);
    const times = await Promise.all(
      others.map((path) => flowTime(path.bffPort, sentinel.event, sentinel.repliedAt, FLOW_LIMIT_MS + 1_000)),
    );
    for (const [index, path] of others.entries()) {
      expect(times[index], `BFF ${path.bffPort} flow time`).toBeLessThanOrEqual(FLOW_LIMIT_MS);
      expected.get(path.bffPort)?.push(sentinel.event);
    }

    // The deleted endpoint's BFF stays at its earlier events for 5 s after the others have the sentinel.
    const quietEnd = Date.now() + QUIET_MS;
    while (Date.now() < quietEnd) {
      const listed = await readBff(deleted.bffPort);
      expect(listed.map((webhook) => webhook.eventId), `BFF ${deleted.bffPort}`).not.toContain(sentinel.event.eventId);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    for (const path of PATHS) await expectExactly(path.bffPort);
  });

  test('req-902-edge-cases AC-3: a stopped receiver does not delay the others', async () => {
    const stopped = pathOf('basic');
    const receiver = stack.receivers.get(stopped.receiverPort);
    expect(receiver?.running).toBe(true);
    await receiver?.stop();
    expect(receiver?.running).toBe(false);
    expect(stack.bffs.get(stopped.bffPort)?.running, 'the Basic BFF stays up').toBe(true);

    const sentinel = await sentinelWrite('AC-3 sentinel');
    const live = [pathOf('none'), pathOf('bearer')];
    const times = await Promise.all(
      live.map((path) => flowTime(path.bffPort, sentinel.event, sentinel.repliedAt, FLOW_LIMIT_MS + 1_000)),
    );
    for (const [index, path] of live.entries()) {
      expect(times[index], `BFF ${path.bffPort} flow time`).toBeLessThanOrEqual(FLOW_LIMIT_MS);
      expected.get(path.bffPort)?.push(sentinel.event);
    }
    for (const path of live) await expectExactly(path.bffPort);

    // The partner-bff contract names 502 UPSTREAM_ERROR for a receiver it cannot reach.
    const unreachable = await callJson<{ error?: { code?: string } }>(`${localUrl(stopped.bffPort)}/v1/webhooks?limit=100`, {
      headers: signInHeaderOf(stopped.bffPort),
    });
    expect(unreachable.status).toBe(502);
    expect(unreachable.raw).toContain('UPSTREAM_ERROR');
  });
});
