import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { buildServices } from '../../../service-images/src/build.js';
import { buildImages } from '../../../service-images/src/images.js';
import { DOMAIN, guideStacks, PARTNER_SECRET, SYSTEM_SECRET } from '../stack.js';
import { block, operations } from '../guide.js';
import { count, logMetrics } from '../log-metrics.js';
import { call, Fargate, MADE, TAG, until } from './fargate.js';
import { GuideShell } from './guide-shell.js';

const bearer = (token = '') => ({ authorization: `Bearer ${token}` });
const HUB = 'HubTaskDefinition';
const API = 'ApiTaskDefinition';
const PARTNER = 'PartnerTaskDefinition';

const REDRIVE = 'Send stuck events back';

test.describe('req-2603-local-proof: the containers that the templates describe carry an event', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(process.platform !== 'linux', 'The test calls the containers at their own addresses, which Docker Desktop does not allow.');

  const before = guideStacks(TAG, MADE);
  // The guide turns partner keys on once the partner exists.
  const { system, partner } = guideStacks(TAG, MADE, {}, { PartnerKeys: 'on' });
  const stacks = [system, partner];
  const metrics = logMetrics(system);
  let folder: string;
  /** Runs the commands of the deploy guide, with stand-ins for `aws` and for the way to the balancer. */
  let shell: GuideShell;
  let aws: Fargate;
  /** The delivery log of the partner endpoint, and the token that reads it. */
  let log: [string, { headers: Record<string, string> }];

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await buildServices();
    await buildImages(TAG);
    aws = new Fargate();
    folder = mkdtempSync(join(tmpdir(), 'aws-guide-'));
    shell = new GuideShell(folder);
    await shell.run(block('Create the system', 1));
    aws.secrets[SYSTEM_SECRET] = shell.secret('webhooks/system');
    await aws.start(stacks);
    await Promise.all([aws.startTask(system, HUB, stacks), aws.startTask(before.system, API, stacks)]);
  });
  test.afterAll(async () => {
    test.setTimeout(60_000);
    await aws?.stop();
    rmSync(folder, { recursive: true, force: true });
  });

  const secretOf = (name: string, key: string) => shell.secret(name)[key] ?? '';
  const createProduct = async () => {
    const product = JSON.parse(await shell.run(block('Send an event', 1))) as { id: string };
    expect(product.id).toMatch(/\w/);
    return product.id;
  };
  const seen = async () => {
    const reply = await call<{ data: { subjectId: string }[] }>('acme-bff', '/v1/webhooks', { headers: bearer(secretOf('webhooks/acme', 'BFF_SIGN_IN_TOKEN')) });
    return reply.status === 200 ? reply.body.data.map((event) => event.subjectId) : [];
  };

  test('AC-1: a partner registers, and its site shows an event with a trace', async ({ page }) => {
    expect(await shell.run(block('Create the system', 3))).toBe('{"status":"ok"}{"status":"ok"}');
    for (const step of [1, 2]) await shell.run(block('Add a partner', step));
    log = [`/v1/endpoints/${shell.variable('ENDPOINT_ID')}/attempts`, { headers: bearer(shell.variable('PARTNER_TOKEN')) }];
    await shell.run(block('Add a partner', 3));
    expect(shell.variable('PARTNER_TOKEN')).toBe('');
    aws.secrets[PARTNER_SECRET] = shell.secret('webhooks/acme');
    await aws.startTask(partner, PARTNER, stacks);

    const id = await createProduct();
    await until(async () => (await seen()).includes(id), 'the event reaches the partner');
    await page.goto(`https://acme.${DOMAIN}`);
    await page.getByLabel(/token/i).fill((await shell.run(block('Send an event', 2))).trim());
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

    // REQ-2702 AC-2: a healthy run counts its event and no fault.
    const counts = count(metrics, (await Promise.all([aws.allLogs(system, HUB), aws.allLogs(before.system, API), aws.allLogs(partner, PARTNER)])).join('\n'));
    expect(counts).toEqual({ LostEvents: 0, OutboxFaults: 0, QueueFaults: 0, LostTraces: 0, EventsSent: 1, EventsFailed: 0 });
  });

  test('AC-2: an event outlasts a restart of the hub, and one outlasts a restart of core-api', async () => {
    // The partner is away, so Svix waits with the event while the hub restarts.
    await aws.stopTask(partner, PARTNER);
    const retried = await createProduct();
    const attempts = async () => (await call<{ data: { statusCode: number | null; trigger: string }[] }>('portal', ...log)).body.data;
    await until(async () => (await attempts()).some(({ statusCode }) => statusCode === 503), 'the first try fails');
    await aws.stopTask(system, HUB);
    await aws.startTask(system, HUB, stacks);

    await aws.control('/bus/down');
    const kept = await createProduct();
    await shell.run(block('Add a partner', 4));
    aws.secrets[SYSTEM_SECRET] = shell.secret('webhooks/system');
    // REQ-2702 AC-2: the bus fault counts under its own metric.
    await until(async () => (count(metrics, await aws.allLogs(before.system, API))['OutboxFaults'] ?? 0) > 0, 'the log shows the bus fault');
    await aws.stopTask(before.system, API);
    await aws.control('/bus/up');
    await aws.startTask(system, API, stacks);

    await aws.startTask(partner, PARTNER, stacks);
    await until(async () => (await seen()).includes(kept), 'the event from the outbox arrives');
    await until(async () => (await seen()).includes(retried), 'the retried event arrives');
    expect(await attempts()).toContainEqual(expect.objectContaining({ statusCode: 204, trigger: 'automatic' }));

    const [, partnerKey = ''] = secretOf('webhooks/system', 'CORE_API_PARTNER_KEYS').split(':');
    const own = await call('api', '/api/v1/orders', { headers: { 'x-api-key': partnerKey } });
    expect(own.status).toBe(200);
  });

  test('REQ-2703 AC-1 and AC-2: the redrive of the operations guide delivers a stuck event, and delivers it once', async () => {
    test.setTimeout(420_000);
    await aws.database('stop');
    const stuck = await createProduct();
    await until(async () => (await aws.queues()).dead === 1, 'the event uses up its tries', 240_000);
    expect((await aws.queues()).depth).toBe(0);
    // The alarm on failed events starts long before the last try.
    expect(count(metrics, await aws.allLogs(system, HUB))['EventsFailed']).toBeGreaterThan(3);
    await aws.database('start');

    await shell.run(block(REDRIVE, 1, operations));
    const [, , eventId = '', ...listed] = (await shell.run(block(REDRIVE, 2, operations))).trim().split('\t');
    expect(listed).toEqual(['product.created', 'every partner']);
    const again = await aws.deadLetter();
    expect(await shell.run(block(REDRIVE, 4, operations))).toContain('TaskHandle');
    expect(await shell.run(block(REDRIVE, 5, operations))).toContain('"Status":"COMPLETED","ApproximateNumberOfMessagesMoved":1');
    await until(async () => (await seen()).includes(stuck), 'the stuck event arrives', 120_000);

    // The operator sends the same event back once more. REQ-2901: the dispatcher refuses the broken one beside it,
    // which ends in the dead-letter queue. The list shows it, and the operator deletes it.
    await aws.enqueue(again);
    await aws.enqueue('{"source":"core-api"}');
    await until(async () => (await aws.queues()).dead === 1, 'the refused event uses up its tries', 120_000);
    expect((await aws.queues()).depth).toBe(0);
    const [refused = '', ...values] = (await shell.run(block(REDRIVE, 2, operations))).trim().split('\t');
    expect(values).toEqual(['-', '-', '-', 'every partner']);
    await shell.run(block(REDRIVE, 3, operations).replace('{message-id}', refused));
    expect((await aws.queues()).dead).toBe(0);
    const attempts = (await call<{ data: { eventId?: string }[] }>('portal', ...log)).body.data;
    expect(attempts.filter((attempt) => attempt.eventId === eventId)).toHaveLength(1);
    expect((await seen()).filter((id) => id === stuck)).toHaveLength(1);
    expect(count(metrics, await aws.allLogs(system, HUB))).toMatchObject({ LostEvents: 0, OutboxFaults: 0, LostTraces: 0 });
  });

  test('REQ-2803: the invite steps give a token that works, and the address of the developer page', async ({ page }) => {
    expect(await shell.run(block('Invite a partner with its own receiver', 1))).toMatch(/^app_\w+\n$/);
    // Another partner has a key already, so this one takes the commands for a later partner.
    const before = shell.secret('webhooks/system')['CORE_API_PARTNER_KEYS'] ?? '';
    await shell.run(block('Add a partner', 5));
    const key = (await shell.run(block('Invite a partner with its own receiver', 2))).trim();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(shell.secret('webhooks/system')['CORE_API_PARTNER_KEYS']).toBe(`${before},${shell.variable('PARTNER_ID')}:${key}`);

    const [token = '', address = ''] = (await shell.run(block('Invite a partner with its own receiver', 3))).trim().split('\n');
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'Get your first webhook' })).toBeVisible();
    const reply = await call<{ data: unknown[] }>('portal', '/v1/endpoints', { headers: bearer(token) });
    expect(reply).toMatchObject({ status: 200, body: { data: [] } });
  });
});
