// REQ-2904: each part stops under load at 1,000 partners, and each accepted write reaches each partner.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { buildServices } from '../../../service-images/src/build.js';
import { buildImages } from '../../../service-images/src/images.js';
import { block, operations } from '../guide.js';
import { count, logMetrics } from '../log-metrics.js';
import { guideStacks, SYSTEM_SECRET } from '../stack.js';
import { call, Fargate, MADE, TAG, until, type LoadPartners } from './fargate.js';
import { GuideShell } from './guide-shell.js';

const PARTNERS = Number(process.env['DRILL_PARTNERS'] ?? 1000);
// The write limit of core-api is lower than the rate that Svix can take.
const WRITE_EVERY_MS = 1_500;
const HUB = 'HubTaskDefinition';
const API = 'ApiTaskDefinition';
const REPLAY = 'Replay a period';
const REPAIRED = 'goes out again';
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.describe('req-2904-failure-drills: a stop under load loses no event', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(process.platform !== 'linux', 'The test calls the containers at their own addresses, which Docker Desktop does not allow.');

  const { system, partner } = guideStacks(TAG, MADE);
  const stacks = [system, partner];
  let folder: string;
  let shell: GuideShell;
  let aws: Fargate;
  let partners: LoadPartners;
  /** The id of each product whose write got a 201. */
  const accepted: string[] = [];
  /** When each of them started. */
  const startedAt: number[] = [];

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    await buildServices();
    await buildImages(TAG);
    aws = new Fargate();
    folder = mkdtempSync(join(tmpdir(), 'aws-drill-'));
    shell = new GuideShell(folder);
    await shell.run(block('Create the system', 1));
    aws.secrets[SYSTEM_SECRET] = shell.secret('webhooks/system');
    await aws.start(stacks);
    await Promise.all([aws.startTask(system, HUB, stacks), aws.startTask(system, API, stacks)]);
    partners = await aws.startLoadPartners();
    await aws.makePartners(PARTNERS);
  });
  test.afterAll(async () => {
    test.setTimeout(60_000);
    await aws?.stop();
    rmSync(folder, { recursive: true, force: true });
  });

  async function write(): Promise<void> {
    const [key = ''] = shell.secret('webhooks/system')['CORE_API_KEYS']?.split(',') ?? [];
    const start = Date.now();
    const body = { name: 'Drill', price: { amount: 1, currency: 'GBP' } };
    const reply = await call<{ id: string }>('api', '/api/v1/products', { method: 'POST', headers: { 'x-api-key': key }, body });
    if (reply.status !== 201) return;
    accepted.push(reply.body.id);
    startedAt.push(start);
  }

  /** The accepted writes that some partner still misses. */
  async function missing(): Promise<string[]> {
    const counts = await partners.counts();
    return accepted.filter((id) => counts[id]?.partners !== PARTNERS);
  }

  const inTheMiddle = () =>
    until(async () => {
      const counts = await partners.counts();
      const last = counts[accepted.at(-1) ?? '']?.partners ?? 0;
      return last > PARTNERS * 0.1 && last < PARTNERS * 0.9;
    }, 'an event reaches some of the partners', 30_000, 20);

  test('AC-1: the hub, core-api, the database, and the receivers each stop in the middle of a write', async () => {
    test.setTimeout(480_000);
    let isOver = false;
    const load = (async () => {
      const writes: Promise<void>[] = [];
      while (!isOver) {
        // A write during a stop of core-api gets no 201, so nobody waits for its event.
        writes.push(write().catch(() => undefined));
        await sleep(WRITE_EVERY_MS);
      }
      await Promise.all(writes);
    })();
    const drills: [string, () => Promise<void>][] = [
      ['hub', () => aws.crashTask(system, HUB, stacks)],
      ['hub', () => aws.crashTask(system, HUB, stacks)],
      ['database', () => aws.crashStore('database', 10_000)],
      ['core-api', () => aws.crashTask(system, API, stacks)],
      ['receivers', async () => {
        await partners.turn('off');
        await sleep(8_000);
        await partners.turn('on');
      }],
    ];
    let repaired = 0;
    try {
      for (const [name, crash] of drills) {
        await until(async () => (await missing()).length <= 1, `the partners catch up before the stop of ${name}`, 150_000);
        // The log of a crashed hub goes away with its containers.
        repaired += (await aws.allLogs(system, HUB)).split(REPAIRED).length - 1;
        await inTheMiddle();
        await crash();
        console.log(`${name} stopped with ${accepted.length} writes made`);
      }
    } finally {
      isOver = true;
      await load;
    }
    await until(async () => (await missing()).length === 0, 'every partner gets every accepted write', 180_000).catch(async (fault: Error) => {
      throw new Error(`${fault.message}. ${(await missing()).length} of ${accepted.length} are short.`);
    });
    repaired += (await aws.allLogs(system, HUB)).split(REPAIRED).length - 1;
    expect(accepted.length).toBeGreaterThan(20);
    expect(await aws.queues()).toMatchObject({ dead: 0 });
    const counts = Object.values(await partners.counts());
    const repeats = counts.reduce((sum, { partners: reached, deliveries }) => sum + deliveries - reached, 0);
    console.log(`${accepted.length} writes reached ${PARTNERS} partners, with ${repeats} repeats and ${repaired} repaired events`);
    // A receiver answers a repeat too, so repeats are rare and not a fault.
    expect(repeats).toBeLessThan((accepted.length * PARTNERS) / 100);
  });

  test('REQ-2903 AC-1 and AC-2: the queue store loses its content, and the replay of the operations guide sends only what is missing', async () => {
    test.setTimeout(400_000);
    const before = await partners.counts();
    // Each replayed event takes over a second at 1,000 partners, so the period holds the last 30 events only.
    const from = new Date(startedAt.at(-30) ?? 0).toISOString();
    await partners.turn('off');
    await write();
    const lost = accepted.at(-1) ?? '';
    await until(async () => (await partners.counts())[lost]?.refused === PARTNERS, 'every partner refuses the event once', 60_000, 20);
    await aws.crashStore('queue', 2_000);
    await partners.turn('on');
    // Svix takes this one, and sends nothing, because its queue came back empty. The alarm on that log line starts.
    await write();
    await until(async () => (count(logMetrics(system), await aws.allLogs(system, HUB))['QueueFaults'] ?? 0) > 0, 'the log shows the stopped queue');
    // The dispatcher gives Svix a minute for the first try of the second event.
    await sleep(65_000);
    expect((await missing()).length).toBe(2);
    await aws.stopTask(system, HUB);
    await aws.startTask(system, HUB, stacks);
    expect((await partners.counts())[lost]?.partners ?? 0).toBeLessThan(PARTNERS);

    await aws.ageRetries();

    await shell.run(block(REPLAY, 1, operations));
    await shell.run(`export FROM=${from} TO=${new Date().toISOString()}`);
    expect(await shell.run(block(REPLAY, 4, operations))).toContain('STARTING');
    expect(await shell.run(block(REPLAY, 5, operations))).toContain('COMPLETED');
    const start = Date.now();
    await until(async () => (await missing()).length === 0 && (await aws.queues()).depth === 0, 'the lost event reaches every partner', 180_000).catch(async (fault: Error) => {
      throw new Error(`${fault.message}. ${(await missing()).length} events are short, and ${(await aws.queues()).depth} wait in the queue.`);
    });
    console.log(`The replay took ${Math.round((Date.now() - start) / 1000)} s`);
    expect((await aws.queues()).dead).toBe(0);
    const after = await partners.counts();
    for (const [id, count] of Object.entries(before)) expect(after[id], id).toEqual(count);
  });
});
