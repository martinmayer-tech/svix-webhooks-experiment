// REQ-1901: core-api keeps each waiting event in a local file (ADR-0048).
import { chmodSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openOutboxFile } from '../../src/events/outbox-file.js';
import { createOutbox } from '../../src/events/outbox.js';
import { loadPublisherSettings } from '../../src/events/settings.js';
import { deletedEvent, fakeBus, outboxPath, recordingLog } from './outbox-support.js';

const noSleep = async () => new Promise<void>((resolve) => setImmediate(resolve));

afterEach(() => vi.restoreAllMocks());

describe('test-req-1901-outbox-file', () => {
  it('AC-1: the file holds an event until the bus accepts it, and then zero bytes', async () => {
    const path = outboxPath();
    const log = recordingLog();
    const file = await openOutboxFile(path, log);
    const bus = fakeBus(false);
    const outbox = createOutbox({ client: bus.client, busName: 'bus', log, file, sleep: noSleep });
    const event = deletedEvent();

    outbox.enqueue(event);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ event, trace: '' });
    expect(statSync(path).mode & 0o777).toBe(0o600);

    bus.state.up = true;
    await outbox.flush();
    expect(bus.ids()).toEqual([event.id]);
    expect(statSync(path).size).toBe(0);
    await outbox.close();
  });

  it('AC-1: a done line names a sent event while others wait, and past the limit the file keeps the waiting ones', async () => {
    const path = outboxPath();
    const file = await openOutboxFile(path, recordingLog(), { maxBytes: 2000 });
    const [first, second] = [deletedEvent(), deletedEvent()];
    file.add({ event: first, trace: '' });
    file.add({ event: second, trace: 'Root=1' });
    file.done([first.id]);
    expect(readFileSync(path, 'utf8')).toContain(`{"done":["${first.id}"]}`);

    for (let i = 0; i < 20; i += 1) {
      const passing = deletedEvent();
      file.add({ event: passing, trace: '' });
      file.done([passing.id]);
    }
    const text = readFileSync(path, 'utf8');
    expect(text.length).toBeLessThan(2500);
    expect(JSON.parse(text.split('\n')[0] ?? '')).toEqual({ event: second, trace: 'Root=1' });
    expect(statSync(path).mode & 0o777).toBe(0o600);
    await file.close();
  });

  it('AC-1: a file that others can read becomes private at the start', async () => {
    const path = outboxPath();
    writeFileSync(path, '');
    chmodSync(path, 0o644);
    const file = await openOutboxFile(path, recordingLog());
    expect(statSync(path).mode & 0o777).toBe(0o600);
    await file.close();
  });

  it('AC-2: a missing setting, a folder, and a path with no folder each stop the start with no value in the line', async () => {
    const env = { EVENTS_PUBLISHER: 'eventbridge', EVENT_BUS_NAME: 'bus', AWS_REGION: 'eu-west-2' };
    expect(() => loadPublisherSettings(env)).toThrow(/^EVENT_OUTBOX_FILE is not set\./);

    const folder = join(dirname(outboxPath()), 'path-marker');
    mkdirSync(folder);
    for (const path of [folder, join(folder, 'missing', 'outbox.jsonl')]) {
      await expect(openOutboxFile(path, recordingLog())).rejects.toThrow(
        new Error('EVENT_OUTBOX_FILE must name a file that core-api can write.'),
      );
    }
  });

  it('AC-2: a folder with a path too long for the guard stops the start', async () => {
    const folder = join(dirname(outboxPath()), 'x'.repeat(90));
    mkdirSync(folder);
    await expect(openOutboxFile(join(folder, 'outbox.jsonl'), recordingLog())).rejects.toThrow(
      new Error('EVENT_OUTBOX_FILE must be in a local folder that core-api can write, with a path under 80 bytes.'),
    );
  });

  it('AC-3: a disk fault fails no enqueue, logs once, and the file recovers by itself', async () => {
    const path = outboxPath();
    const log = recordingLog();
    const file = await openOutboxFile(path, log, { retryMs: 60 });
    const bus = fakeBus(false);
    const outbox = createOutbox({ client: bus.client, busName: 'bus', log, file, sleep: () => new Promise(() => undefined) });
    const events = [deletedEvent(), deletedEvent(), deletedEvent()];
    outbox.enqueue(events[0]!);

    // Each write leaves half a line and then fails, as a full disk does.
    const real = fs.writeSync;
    const full = vi.spyOn(fs, 'writeSync').mockImplementation(((fd: number, bytes: Buffer) => {
      real(fd, bytes, 0, Math.floor(bytes.length / 2));
      throw Object.assign(new Error(`ENOSPC: no space left, write ${path}`), { code: 'ENOSPC' });
    }) as unknown as typeof fs.writeSync);
    outbox.enqueue(events[1]!);
    outbox.enqueue(events[2]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const faults = () => log.lines.filter((line) => line.message.startsWith('event outbox file fault'));
    expect(faults()).toEqual([
      { level: 'error', fields: { code: 'ENOSPC' }, message: 'event outbox file fault, events wait in memory only' },
    ]);
    // The fault leaves whole lines only, and no other file.
    expect(readFileSync(path, 'utf8')).toBe(`${JSON.stringify({ event: events[0], trace: '' })}\n`);
    expect(readdirSync(dirname(path)).filter((name) => !name.endsWith('.sock'))).toEqual(['outbox.jsonl']);

    full.mockRestore();
    await vi.waitFor(() => expect(log.lines.at(-1)?.message).toBe('event outbox file works again'));
    const kept = readFileSync(path, 'utf8').trim().split('\n').map((line) => (JSON.parse(line) as { event: unknown }).event);
    expect(kept).toEqual(events);
    expect(faults()).toHaveLength(1);
    await outbox.close();
  });

  it('REQ-2702 AC-2: a disk fault that stays logs once a minute', async () => {
    const log = recordingLog();
    const file = await openOutboxFile(outboxPath(), log, { retryMs: 10 });
    const now = vi.spyOn(Date, 'now');
    const full = vi.spyOn(fs, 'writeSync').mockImplementation(() => {
      throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' });
    });
    const faults = () => log.lines.filter((line) => line.message.startsWith('event outbox file fault')).length;
    now.mockReturnValue(1_000_000);
    file.add({ event: deletedEvent(), trace: '' });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(faults()).toBe(1);
    now.mockReturnValue(1_060_000);
    await vi.waitFor(() => expect(faults()).toBe(2));
    now.mockRestore();
    full.mockRestore();
    await vi.waitFor(() => expect(log.lines.at(-1)?.message).toBe('event outbox file works again'));
    await file.close();
  });

  it('AC-3: a send during a disk fault reaches the file after it, and a failed rewrite leaves no draft', async () => {
    const path = outboxPath();
    const file = await openOutboxFile(path, recordingLog(), { retryMs: 30, maxBytes: 300 });
    const [first, second, third] = [deletedEvent(), deletedEvent(), deletedEvent()];
    file.add({ event: first, trace: '' });
    const sync = vi.spyOn(fs, 'fsyncSync').mockImplementation(() => {
      throw Object.assign(new Error('EIO'), { code: 'EIO' });
    });
    file.add({ event: second, trace: '' });
    file.done([first.id]);
    file.add({ event: third, trace: '' });
    expect(readdirSync(dirname(path)).filter((name) => !name.endsWith('.sock'))).toEqual(['outbox.jsonl']);
    sync.mockRestore();
    await file.close();
    const next = await openOutboxFile(path, recordingLog());
    expect(next.kept.map(({ event }) => event)).toEqual([second, third]);
    await next.close();
  });
});
