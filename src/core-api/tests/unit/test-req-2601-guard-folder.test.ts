// REQ-2601: the outbox guard can sit on a local disk while the file sits on a shared one (ADR-0062).
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openOutboxFile } from '../../src/events/outbox-file.js';
import { loadPublisherSettings } from '../../src/events/settings.js';

const log = { info: () => undefined, warn: () => undefined, error: () => undefined };
const ENV = { EVENTS_PUBLISHER: 'eventbridge', EVENT_BUS_NAME: 'bus', AWS_REGION: 'eu-west-2', EVENT_OUTBOX_FILE: '/outbox/events.jsonl' };

describe('test-req-2601-guard-folder', () => {
  let root = '';
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'guard-'));
    for (const folder of ['shared', 'local', 'x'.repeat(90)]) mkdirSync(join(root, folder));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('AC-2: the socket goes to the guard folder, and a second process on the host stops', async () => {
    const path = join(root, 'shared', 'events.jsonl');
    const guardFolder = join(root, 'local');
    const file = await openOutboxFile(path, log, { guardFolder });
    expect(readdirSync(join(root, 'shared'))).toEqual(['events.jsonl']);
    expect(readdirSync(guardFolder)).toEqual([expect.stringMatching(/^\.outbox-[0-9a-f]{8}\.sock$/)]);
    await expect(openOutboxFile(path, log, { guardFolder })).rejects.toThrow(/another core-api process uses/);
    await file.close();
    expect(readdirSync(guardFolder)).toEqual([]);
  });

  it('AC-2: a long file path is fine when the guard folder is short', async () => {
    const path = join(root, 'x'.repeat(90), 'events.jsonl');
    await expect(openOutboxFile(path, log)).rejects.toThrow(/under 80 bytes/);
    await (await openOutboxFile(path, log, { guardFolder: join(root, 'local') })).close();
  });

  it('AC-2: a guard folder that does not exist stops the start and names the setting', async () => {
    const opening = openOutboxFile(join(root, 'shared', 'events.jsonl'), log, { guardFolder: join(root, 'none') });
    await expect(opening).rejects.toThrow('EVENT_OUTBOX_GUARD_FOLDER must be a local folder that core-api can write, with a path under 80 bytes.');
  });

  it('AC-2: reads the setting, and unset or empty keeps the guard beside the file', () => {
    expect(loadPublisherSettings({ ...ENV, EVENT_OUTBOX_GUARD_FOLDER: '/run/task' })).toMatchObject({ outboxGuardFolder: '/run/task' });
    for (const env of [ENV, { ...ENV, EVENT_OUTBOX_GUARD_FOLDER: '' }]) expect(loadPublisherSettings(env)).not.toHaveProperty('outboxGuardFolder');
  });
});
