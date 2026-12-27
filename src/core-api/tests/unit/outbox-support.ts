import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import type { PutEventsClient, PutEventsEntry } from '../../src/events/client.js';
import type { EventLog } from '../../src/events/outbox.js';

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** The path of an outbox file in a new temp folder. The folder goes after the test. */
export function outboxPath(): string {
  const folder = mkdtempSync(join(tmpdir(), 'outbox-'));
  folders.push(folder);
  return join(folder, 'outbox.jsonl');
}

export function deletedEvent(): ApiEvent {
  return { id: randomUUID(), type: 'product.deleted', occurredAt: new Date().toISOString(), data: { id: randomUUID() } };
}

export interface LogLine {
  level: 'info' | 'error';
  fields: Record<string, unknown>;
  message: string;
}

export function recordingLog(): EventLog & { lines: LogLine[] } {
  const lines: LogLine[] = [];
  const at = (level: LogLine['level']) => (fields: object, message: string) =>
    void lines.push({ level, fields: fields as Record<string, unknown>, message });
  return { lines, info: at('info'), error: at('error') };
}

/** A fake bus. `state.up` false makes each call throw. `sent` holds the entries it accepted. */
export function fakeBus(up = true) {
  const state = { up, calls: 0 };
  const sent: PutEventsEntry[] = [];
  const client: PutEventsClient = {
    async putEvents(entries) {
      state.calls += 1;
      if (!state.up) throw new Error('service unavailable');
      sent.push(...entries);
      return { FailedEntryCount: 0, Entries: entries.map(() => ({ EventId: randomUUID() })) };
    },
  };
  return { state, sent, client, ids: () => sent.map((entry) => (JSON.parse(entry.Detail) as ApiEvent).id) };
}
