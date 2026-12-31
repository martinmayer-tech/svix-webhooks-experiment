// REQ-2001: SVIX_MAX_IN_FLIGHT caps the Svix calls that run at once (ADR-0049).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createSender, type SvixMessageApi } from '../../src/sender.js';
import { NO_ENDPOINTS } from './no-repair.js';
import { loadDispatcherSettings } from '../../src/settings.js';

const ENV = {
  SQS_QUEUE_URL: 'http://127.0.0.1:4020/000000000000/dispatch',
  AWS_REGION: 'eu-west-2',
  SVIX_SERVER_URL: 'http://127.0.0.1:8071',
  SVIX_AUTH_TOKEN: 'token',
};

/** Sends 2 events to 40 applications and returns the most calls that were open at once. */
async function peakCalls(limit?: number): Promise<number> {
  let open = 0;
  let peak = 0;
  const api: SvixMessageApi = {
    ...NO_ENDPOINTS,
    listApplicationIds: async () => Array.from({ length: 40 }, (_, n) => `app_${n}`),
    async createMessage() {
      open += 1;
      peak = Math.max(peak, open);
      await new Promise<void>((resolve) => setImmediate(resolve));
      open -= 1;
    },
  };
  const events = Array.from({ length: 2 }, () => ({
    id: randomUUID(),
    type: 'category.deleted',
    occurredAt: new Date().toISOString(),
    data: { id: randomUUID() },
  }));
  const results = await createSender(api, limit).sendBatch(events as Parameters<ReturnType<typeof createSender>['sendBatch']>[0]);
  expect(results.map((result) => result.outcome)).toEqual(['sent', 'sent']);
  return peak;
}

describe('test-req-2001-calls-in-flight', () => {
  it('AC-1: the sender reaches its limit and never passes it, with 32 as the default', async () => {
    expect(await peakCalls(5)).toBe(5);
    expect(await peakCalls(1)).toBe(1);
    expect(await peakCalls()).toBe(32);
  });

  it('AC-2: the setting takes 1 to 256, and defaults to 32', () => {
    expect(loadDispatcherSettings(ENV).maxInFlight).toBe(32);
    for (const value of ['1', '256']) {
      expect(loadDispatcherSettings({ ...ENV, SVIX_MAX_IN_FLIGHT: value }).maxInFlight).toBe(Number(value));
    }
    for (const value of ['0', '257', '1.5', '-1', 'many', '1e2']) {
      expect(() => loadDispatcherSettings({ ...ENV, SVIX_MAX_IN_FLIGHT: value }), value).toThrow(
        new Error('SVIX_MAX_IN_FLIGHT must be a whole number from 1 to 256.'),
      );
    }
  });
});
