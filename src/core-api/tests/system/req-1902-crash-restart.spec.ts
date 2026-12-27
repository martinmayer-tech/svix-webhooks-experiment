// REQ-1902 AC-1 and AC-3: a SIGKILL during a bus outage loses no event of an answered write (ADR-0048).
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { createFakeEventBridge, type RecordedEntry } from './fake-eventbridge.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = Number(process.env['CORE_API_CRASH_PORT'] ?? 3006);
const BUS_PORT = Number(process.env['CORE_API_CRASH_BUS_PORT'] ?? 4011);
const API = `http://127.0.0.1:${PORT}`;
const BUS = `http://127.0.0.1:${BUS_PORT}`;

const folder = mkdtempSync(join(tmpdir(), 'crash-spec-'));
const file = join(folder, 'outbox.jsonl');
const children: ChildProcess[] = [];
let bus: Server | undefined;

function start(port = PORT) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: ROOT,
    env: {
      PATH: process.env['PATH'],
      CORE_API_KEYS: 'crash-spec-key',
      PORT: String(port),
      RATE_LIMIT_PER_MINUTE: '100000',
      EVENTS_PUBLISHER: 'eventbridge',
      EVENT_BUS_NAME: 'crash-spec',
      EVENT_OUTBOX_FILE: file,
      AWS_REGION: 'eu-west-2',
      EVENTBRIDGE_ENDPOINT: BUS,
      // These are not credentials. The SDK needs a key pair to sign, and the fake ignores the signature.
      AWS_ACCESS_KEY_ID: 'test',
      AWS_SECRET_ACCESS_KEY: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  const output = { text: '' };
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => (output.text += chunk.toString()));
  return { child, output };
}

const healthy = () => fetch(`${API}/health`).then((reply) => reply.status, () => 0);

test.afterAll(() => {
  for (const child of children) child.kill('SIGKILL');
  bus?.close();
  rmSync(folder, { recursive: true, force: true });
});

test('req-1902-restart AC-1, AC-3: a SIGKILL among open writes loses no event of an answered one', async () => {
  const first = start();
  await expect.poll(healthy, { timeout: 20_000 }).toBe(200);

  // Ten clients write until the process dies. Nothing listens on the bus port.
  const answered: string[] = [];
  const client = async () => {
    for (;;) {
      const reply = await fetch(`${API}/api/v1/products`, {
        method: 'POST',
        headers: { 'x-api-key': 'crash-spec-key', 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Crash', price: { amount: 1, currency: 'GBP' } }),
      });
      if (reply.status !== 201) throw new Error(`write got ${reply.status}`);
      answered.push(((await reply.json()) as { id: string }).id);
      if (answered.length === 500) first.child.kill('SIGKILL');
    }
  };
  await Promise.allSettled(Array.from({ length: 10 }, client));
  if (first.child.signalCode === null) await once(first.child, 'exit');
  expect(first.child.signalCode).toBe('SIGKILL');
  expect(answered.length).toBeGreaterThanOrEqual(500);

  bus = createFakeEventBridge().listen(BUS_PORT, '127.0.0.1');
  await once(bus, 'listening');
  const second = start();
  const arrived = async () =>
    ((await (await fetch(`${BUS}/_events`)).json()) as RecordedEntry[]).map(
      (entry) => (JSON.parse(entry.Detail) as { data: { id: string } }).data.id,
    );
  await expect.poll(async () => (await arrived()).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(answered.length);
  await expect.poll(healthy, { timeout: 20_000 }).toBe(200);
  const ids = await arrived();
  expect(answered.filter((id) => !ids.includes(id))).toEqual([]);
  expect(new Set(ids).size).toBe(ids.length);
  await expect.poll(() => statSync(file).size).toBe(0);

  // A second process on the same file does not start.
  const third = start(PORT + 1);
  await once(third.child, 'exit');
  expect(third.child.exitCode).toBe(1);
  expect(third.output.text).toContain('EVENT_OUTBOX_FILE names a file that another core-api process uses.');
  expect(third.output.text).not.toContain(folder);

  second.child.kill('SIGTERM');
  await once(second.child, 'exit');
  expect(second.child.exitCode).toBe(0);
});
