import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { buildServices } from '../../../service-images/src/build.js';
import { buildImages } from '../../../service-images/src/images.js';
import { DOMAIN, guideStacks, PARTNER_SECRET, SYSTEM_SECRET } from '../stack.js';
import { call, Fargate, MADE, TAG, until } from './fargate.js';

const makeSecrets = (kind: string) =>
  JSON.parse(execFileSync('npx', ['tsx', fileURLToPath(new URL('../../src/make-secrets.ts', import.meta.url)), kind], { encoding: 'utf8' })) as Record<string, string>;
const bearer = (token = '') => ({ authorization: `Bearer ${token}` });
const HUB = 'HubTaskDefinition';
const API = 'ApiTaskDefinition';
const PARTNER = 'PartnerTaskDefinition';

test.describe('req-2603-local-proof: the containers that the templates describe carry an event', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(process.platform !== 'linux', 'The test calls the containers at their own addresses, which Docker Desktop does not allow.');

  const before = guideStacks(TAG, MADE);
  // The guide turns partner keys on once the partner exists.
  const { system, partner } = guideStacks(TAG, MADE, {}, { PartnerKeys: 'on' });
  const stacks = [system, partner];
  const systemSecrets = makeSecrets('system');
  const partnerSecrets = makeSecrets('partner');
  const partnerKey = 'a-made-up-key-of-the-partner';
  let aws: Fargate;
  /** The delivery log of the partner endpoint, and the token that reads it. */
  let log: [string, { headers: Record<string, string> }];

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await buildServices();
    await buildImages(TAG);
    aws = new Fargate();
    aws.secrets[SYSTEM_SECRET] = systemSecrets;
    aws.secrets[PARTNER_SECRET] = partnerSecrets;
    await aws.start(stacks);
    await Promise.all([aws.startTask(system, HUB, stacks), aws.startTask(before.system, API, stacks)]);
  });
  test.afterAll(async () => {
    test.setTimeout(60_000);
    await aws?.stop();
  });

  const createProduct = async (name: string) => {
    const headers = { 'x-api-key': systemSecrets['CORE_API_KEYS'] ?? '' };
    const product = await call<{ id: string }>('api', '/api/v1/products', { method: 'POST', headers, body: { name, price: { amount: 100, currency: 'GBP' } } });
    expect(product.status).toBe(201);
    return product.body.id;
  };
  const seen = async () => {
    const reply = await call<{ data: { subjectId: string }[] }>('acme-bff', '/v1/webhooks', { headers: bearer(partnerSecrets['BFF_SIGN_IN_TOKEN']) });
    return reply.status === 200 ? reply.body.data.map((event) => event.subjectId) : [];
  };

  test('AC-1: a partner registers, and its site shows an event with a trace', async ({ page }) => {
    const made = await call<{ id: string; token: string }>('portal', '/v1/partners', {
      method: 'POST',
      headers: bearer(systemSecrets['PORTAL_OPERATOR_TOKEN']),
      body: { name: 'Acme' },
    });
    expect(made.status).toBe(201);
    systemSecrets['CORE_API_PARTNER_KEYS'] = `${made.body.id}:${partnerKey}`;
    const headers = bearer(made.body.token);
    const url = `https://acme-receiver.${DOMAIN}/webhooks`;
    const auth = { type: 'bearer', token: partnerSecrets['RECEIVER_AUTH_TOKEN'] };
    const endpoint = await call<{ id: string }>('portal', '/v1/endpoints', { method: 'POST', headers, body: { url, auth } });
    expect(endpoint.status).toBe(201);
    const secret = await call<{ key: string }>('portal', `/v1/endpoints/${endpoint.body.id}/secret`, { headers });
    partnerSecrets['RECEIVER_SIGNING_SECRET'] = secret.body.key;
    log = [`/v1/endpoints/${endpoint.body.id}/attempts`, { headers }];
    await aws.startTask(partner, PARTNER, stacks);

    const id = await createProduct('Crosses the templates');
    await until(async () => (await seen()).includes(id), 'the event reaches the partner');
    await page.goto(`https://acme.${DOMAIN}`);
    await page.getByLabel(/token/i).fill(partnerSecrets['BFF_SIGN_IN_TOKEN'] ?? '');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('body')).toContainText('product.created');

    await until(async () => {
      const traces = new Map<string, Set<string>>();
      for (const { trace_id, metadata } of await aws.control('/segments')) {
        const service = metadata?.default['otel.resource.service.name'];
        if (service !== undefined) traces.set(trace_id, (traces.get(trace_id) ?? new Set()).add(service));
      }
      const services = [...traces.values()];
      return services.some((one) => one.has('core-api') && one.has('webhook-dispatcher')) && services.some((one) => one.has('partner-receiver'));
    }, 'X-Ray gets the traces of the event');
    // A health check every few seconds would cost more than the traces of the events.
    const routes = (await aws.control('/segments')).map(({ metadata }) => metadata?.default['http.route']);
    expect(routes).toContain('/webhooks');
    expect(routes).not.toContain('/health');
  });

  test('AC-2: an event outlasts a restart of the hub, and one outlasts a restart of core-api', async () => {
    // The partner is away, so Svix waits with the event while the hub restarts.
    await aws.stopTask(partner, PARTNER);
    const retried = await createProduct('Waits in Svix');
    const attempts = async () => (await call<{ data: { statusCode: number | null; trigger: string }[] }>('portal', ...log)).body.data;
    await until(async () => (await attempts()).some(({ statusCode }) => statusCode === 503), 'the first try fails');
    await aws.stopTask(system, HUB);
    await aws.startTask(system, HUB, stacks);

    await aws.control('/bus/down');
    const kept = await createProduct('Waits in the outbox');
    await aws.stopTask(before.system, API);
    await aws.control('/bus/up');
    await aws.startTask(system, API, stacks);

    await aws.startTask(partner, PARTNER, stacks);
    expect(await seen()).toEqual([]);
    await until(async () => (await seen()).includes(kept), 'the event from the outbox arrives');
    await until(async () => (await seen()).includes(retried), 'the retried event arrives');
    expect(await attempts()).toContainEqual(expect.objectContaining({ statusCode: 204, trigger: 'automatic' }));

    const own = await call('api', '/api/v1/orders', { headers: { 'x-api-key': partnerKey } });
    expect(own.status).toBe(200);
  });
});
