// REQ-1902: a start sends the events that the last process left (ADR-0048).
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { openOutboxFile } from '../../src/events/outbox-file.js';
import { createOutbox } from '../../src/events/outbox.js';
import { deletedEvent, fakeBus, outboxPath, recordingLog } from './outbox-support.js';

const IN_USE = 'EVENT_OUTBOX_FILE names a file that another core-api process uses.';
const line = (value: unknown) => `${JSON.stringify(value)}\n`;

describe('test-req-1902-restart', () => {
  it('AC-1: a start sends what has no done line, in order, with its trace header, before a later event', async () => {
    const path = outboxPath();
    const events = Array.from({ length: 13 }, () => deletedEvent());
    writeFileSync(path, events.map((event, n) => line({ event, trace: `Root=${n}` })).join('') + line({ done: [events[0]!.id] }));
    const log = recordingLog();
    const file = await openOutboxFile(path, log);
    const bus = fakeBus();
    const outbox = createOutbox({ client: bus.client, busName: 'bus', log, file });
    const later = deletedEvent();
    outbox.enqueue(later);
    await outbox.flush();

    expect(bus.ids()).toEqual([...events.slice(1), later].map((event) => event.id));
    expect(bus.sent[0]?.TraceHeader).toBe('Root=1');
    expect(log.lines[0]).toEqual({ level: 'info', fields: { kept: 12, damaged: 0 }, message: 'event outbox file read' });
    expect(readFileSync(path, 'utf8')).toBe('');
    await outbox.close();
  });

  it('AC-2: damaged lines cost those lines only, and a torn last line counts as no damage', async () => {
    const path = outboxPath();
    const [first, second] = [deletedEvent(), deletedEvent()];
    const text = [
      line({ event: first, trace: '' }),
      'body-marker{"event"\n',
      line({ event: { id: 'x' }, trace: '' }),
      line({ event: { ...second, type: 'no.such' }, trace: '' }),
      line({ done: 'x' }),
      line(null),
      '\0\0\0\n',
      line({ event: second, trace: '' }),
      '{"event":{"id":"torn',
    ].join('');
    writeFileSync(path, text);
    const log = recordingLog();
    const file = await openOutboxFile(path, log);

    expect(file.kept.map(({ event }) => event)).toEqual([first, second]);
    expect(log.lines).toEqual([{ level: 'error', fields: { kept: 2, damaged: 6 }, message: 'event outbox file read, damaged lines skipped' }]);
    expect(readFileSync(`${path}.damaged`, 'utf8')).toBe(text);
    expect(readFileSync(path, 'utf8')).toBe(line({ event: first, trace: '' }) + line({ event: second, trace: '' }));
    await file.close();

    writeFileSync(`${path}2`, line({ event: first, trace: '' }) + '{"event":{"id":"torn');
    const torn = await openOutboxFile(`${path}2`, recordingLog());
    expect(torn.kept).toHaveLength(1);
    expect(existsSync(`${path}2.damaged`)).toBe(false);
    await torn.close();
  });

  it('AC-3: a second opener fails while the first is open, by any name of the file, and works after it closes', async () => {
    const path = outboxPath();
    const first = await openOutboxFile(path, recordingLog());
    symlinkSync(path, `${path}.link`);
    await expect(openOutboxFile(path, recordingLog())).rejects.toThrow(new Error(IN_USE));
    await expect(openOutboxFile(`${path}.link`, recordingLog())).rejects.toThrow(new Error(IN_USE));
    await first.close();
    await (await openOutboxFile(path, recordingLog())).close();
  });

  it('AC-3: a file opens again after its process got SIGKILL', async () => {
    const path = outboxPath();
    const event = deletedEvent();
    const script = `
      const { openOutboxFile } = await import(${JSON.stringify(new URL('../../src/events/outbox-file.ts', import.meta.url).href)});
      const file = await openOutboxFile(${JSON.stringify(path)}, { info() {}, error() {} });
      file.add({ event: ${JSON.stringify(event)}, trace: '' });
      console.log('ready');
      setInterval(() => {}, 1000);
    `;
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await once(child.stdout, 'data');
    await expect(openOutboxFile(path, recordingLog())).rejects.toThrow(new Error(IN_USE));
    child.kill('SIGKILL');
    await once(child, 'exit');

    const file = await openOutboxFile(path, recordingLog());
    expect(file.kept).toEqual([{ event, trace: '' }]);
    await file.close();
  }, 20_000);

  it('NFR-003: 10,000 kept events load within 2 s', async () => {
    const path = outboxPath();
    writeFileSync(path, Array.from({ length: 10_000 }, () => line({ event: { ...deletedEvent(), pad: 'x'.repeat(900) }, trace: '' })).join(''));
    const start = performance.now();
    const file = await openOutboxFile(path, recordingLog());
    expect(performance.now() - start).toBeLessThan(2000);
    expect(file.kept).toHaveLength(10_000);
    await file.close();
  });
});
