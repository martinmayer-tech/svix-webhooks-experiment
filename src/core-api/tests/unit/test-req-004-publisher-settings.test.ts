import { describe, expect, it, vi } from 'vitest';
import type { EventLog } from '../../src/events/outbox.js';
import { createEventSink, loadPublisherSettings } from '../../src/events/settings.js';

const silentLog: EventLog = {
  info() {},
  error() {},
};

/** The message of the error `run` throws. */
function thrownMessage(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('expected loadPublisherSettings to throw');
}

describe('req-004-publisher-settings: EVENTS_PUBLISHER picks none or eventbridge and defaults to none', () => {
  it('AC-1: with no EVENTS_PUBLISHER the publisher is none, no AWS setting is read, and no client is built', async () => {
    const read: string[] = [];
    const env = new Proxy({} as Record<string, string | undefined>, {
      get(target, key) {
        read.push(String(key));
        return Reflect.get(target, key);
      },
    });

    const settings = loadPublisherSettings(env);

    expect(settings).toEqual({ publisher: 'none' });
    expect(read.filter((key) => /^(AWS_|EVENT_BUS_NAME|EVENT_OUTBOX_FILE|EVENTBRIDGE_)/.test(key))).toEqual([]);

    const clientFactory = vi.fn();
    const sink = await createEventSink(settings, silentLog, clientFactory);
    sink.enqueue({
      id: '7b1d6c2e-8f0a-4a52-9a43-0f9d8f3c2b11',
      type: 'category.deleted',
      occurredAt: new Date().toISOString(),
      data: { id: '1f6e2a4b-3c5d-4e7f-8a9b-0c1d2e3f4a5b' },
    });
    await sink.close();
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('AC-2: eventbridge with no EVENT_BUS_NAME throws an error that names EVENT_BUS_NAME', () => {
    const message = thrownMessage(() =>
      loadPublisherSettings({ EVENTS_PUBLISHER: 'eventbridge', AWS_REGION: 'eu-west-1' }),
    );
    expect(message).toContain('EVENT_BUS_NAME');
  });

  it('AC-3: an unknown publisher throws an error that names EVENTS_PUBLISHER, none, and eventbridge', () => {
    const message = thrownMessage(() => loadPublisherSettings({ EVENTS_PUBLISHER: 'kafka' }));
    expect(message).toContain('EVENTS_PUBLISHER');
    expect(message).toContain('none');
    expect(message).toContain('eventbridge');
  });

  it('refuses a bus name that AWS cannot accept, and accepts a name and an ARN (ADR-0048)', () => {
    const load = (name: string) =>
      loadPublisherSettings({ EVENTS_PUBLISHER: 'eventbridge', EVENT_BUS_NAME: name, AWS_REGION: 'eu-west-2', EVENT_OUTBOX_FILE: 'outbox.jsonl' });
    for (const name of ['bus marker', 'bus!', 'x'.repeat(1601)]) {
      expect(() => load(name)).toThrow(new Error('EVENT_BUS_NAME must be the name or the ARN of an event bus.'));
    }
    for (const name of ['default', 'arn:aws:events:eu-west-2:123456789012:event-bus/orders_1.x']) {
      expect(load(name)).toMatchObject({ busName: name });
    }
  });
});
