// REQ-1504 core-api part: a bad EVENTS_PUBLISHER stops the start with one line that never holds the value (ADR-0043).

import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPublisherSettings } from '../../src/events/settings.js';

const CORE_API_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const PUBLISHER_MESSAGE = 'EVENTS_PUBLISHER must be none or eventbridge.';

/** Starts `src/server.ts` with only the given settings and resolves when the process exits. */
function startServer(env: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(TSX_BIN, ['src/server.ts'], {
      cwd: CORE_API_ROOT,
      env: { PATH: process.env['PATH'] ?? '', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    const timer = setTimeout(() => child.kill('SIGKILL'), 20_000);
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
}

describe('req-1504-settings-that-can-work: core-api keeps a setting value out of its start error', () => {
  it('throws the fixed EVENTS_PUBLISHER message for any unknown value', () => {
    for (const value of ['secret-marker', 'EventBridge', ' none', 'https://user:secret-marker@bus']) {
      expect(() => loadPublisherSettings({ EVENTS_PUBLISHER: value }), value).toThrow(new Error(PUBLISHER_MESSAGE));
    }
  });

  it('stops the start with exit code 1 and that one line', async () => {
    const result = await startServer({
      CORE_API_KEYS: randomUUID(),
      PORT: '3999',
      HOST: '127.0.0.1',
      EVENTS_PUBLISHER: 'secret-marker',
    });
    expect(result.code).toBe(1);
    expect(result.output.trim()).toBe(PUBLISHER_MESSAGE);
  }, 30_000);
});
