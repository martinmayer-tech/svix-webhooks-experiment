// REGRESSION-CANDIDATE: covers the whole system from the six images, tagged for human review
import { expect, test } from '@playwright/test';
import { buildServices, type ServiceId } from '../../../service-images/src/build.js';
import { buildImages, imageName } from '../../../service-images/src/images.js';
import { bearerHeader, callJson, coreApiUrl, EndToEndStack, localUrl, PATHS, portalUrl, PORTS, required, signInTokenOf, waitFor } from './support.js';

const FLOW_WAIT_MS = 30_000;
const [PATH] = PATHS;
const TAG = 'end-to-end';

test.describe('req-2504-from-images: an event crosses the system in containers only', () => {
  test.skip(process.platform !== 'linux', 'The containers use the host network, which Docker Desktop does not share.');

  const stack = new EndToEndStack((component) => imageName(component as ServiceId, TAG));

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    await buildServices();
    await buildImages(TAG);
    await stack.startCore();
  });
  test.afterAll(() => stack.stop());

  const createProduct = async (name: string) => {
    const product = await callJson<{ id: string }>(coreApiUrl('/api/v1/products'), {
      method: 'POST',
      headers: { 'x-api-key': required('E2E_TEST_CORE_API_KEY') },
      body: { name, price: { amount: 100, currency: 'GBP' } },
    });
    expect(product.status).toBe(201);
    return product.body.id;
  };

  test('AC-1, AC-2: a partner sees an event on the site, and one that waited for a new container', async ({ page }) => {
    test.setTimeout(120_000);
    if (PATH === undefined) throw new Error('The suite has no partner path.');
    const headers = bearerHeader(stack.partner?.token ?? '');
    const endpoint = await callJson<{ id: string }>(portalUrl('/v1/endpoints'), {
      method: 'POST',
      headers,
      body: { url: `${localUrl(PATH.receiverPort)}/webhooks`, auth: { type: 'none' } },
    });
    expect(endpoint.status).toBe(201);
    const secret = await callJson<{ key: string }>(portalUrl(`/v1/endpoints/${endpoint.body.id}/secret`), { headers });
    const readToken = required(`E2E_TEST_READ_TOKEN_${PATH.receiverPort}`);
    await stack.startService('partner-receiver', PATH.receiverPort, {
      RECEIVER_SIGNING_SECRET: secret.body.key,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: readToken,
    });
    await stack.startService('partner-bff', PATH.bffPort, {
      RECEIVER_URL: localUrl(PATH.receiverPort),
      RECEIVER_READ_TOKEN: readToken,
      BFF_SIGN_IN_TOKEN: signInTokenOf(PATH),
      BFF_ALLOWED_ORIGIN: localUrl(PORTS.site),
    });
    await stack.startSite(PATH.bffPort);
    const seen = async () => {
      const reply = await callJson<{ data: { subjectId: string }[] }>(`${localUrl(PATH.bffPort)}/v1/webhooks`, { headers: bearerHeader(signInTokenOf(PATH)) });
      return reply.body.data.map((event) => event.subjectId);
    };

    const first = await createProduct('From a container');
    await waitFor(async () => (await seen()).includes(first), FLOW_WAIT_MS, 'the first event arrives');

    const { fakeAws } = stack;
    const coreApi = stack.services.find((service) => service.name === 'core-api');
    if (fakeAws === undefined || coreApi === undefined) throw new Error('The stack did not start.');
    fakeAws.busDown = true;
    const second = await createProduct('Waits in the outbox');
    await coreApi.stop();
    expect(coreApi.running).toBe(false);
    fakeAws.busDown = false;
    expect(fakeAws.published.map((event) => event.data['id'])).toEqual([first]);
    await stack.startCoreApi();
    await waitFor(async () => (await seen()).includes(second), FLOW_WAIT_MS, 'the waiting event arrives');

    await page.goto(localUrl(PORTS.site));
    await page.getByLabel(/token/i).fill(signInTokenOf(PATH));
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('body')).toContainText('product.created');
  });
});
