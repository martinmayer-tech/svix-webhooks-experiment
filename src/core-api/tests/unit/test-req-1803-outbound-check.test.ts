// REQ-1803: no event or AWS credential leaves for a remote host in clear text (ADR-0047).
import { describe, expect, it } from 'vitest';
import { loadPublisherSettings } from '../../src/events/settings.js';

describe('test-req-1803-outbound-check', () => {
  it('AC-1: refuses http to a remote host in EVENTBRIDGE_ENDPOINT', () => {
    const load = (url: string) =>
      loadPublisherSettings({
        EVENTS_PUBLISHER: 'eventbridge',
        EVENT_BUS_NAME: 'bus',
        AWS_REGION: 'eu-west-2',
        EVENT_OUTBOX_FILE: 'outbox.jsonl',
        EVENTBRIDGE_ENDPOINT: url,
      });
    const message = 'EVENTBRIDGE_ENDPOINT must use https unless its host is a loopback address.';
    expect(() => load('http://url-marker.test')).toThrow(new Error(message));
    expect(() => load('https://url-marker.test')).not.toThrow();
    expect(() => load('http://127.0.0.1:4566')).not.toThrow();
  });
});
