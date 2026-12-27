// REQ-1803: no secret leaves for a remote host in clear text (ADR-0047).
import { describe, expect, it } from 'vitest';
import { loadDispatcherSettings } from '../../src/settings.js';

const ENV = { AWS_REGION: 'eu-west-2', SQS_QUEUE_URL: 'http://127.0.0.1:9/000000000000/q', SVIX_AUTH_TOKEN: 'svix-token-for-tests' };
const MESSAGE = 'SVIX_SERVER_URL must use https unless its host is a loopback address.';

describe('test-req-1803-outbound-check', () => {
  it('AC-1: refuses http to a remote host, and takes https to any host and http to loopback', () => {
    const load = (url: string) => loadDispatcherSettings({ ...ENV, SVIX_SERVER_URL: url });
    for (const url of ['http://url-marker.test:3300', 'HTTP://10.0.0.5', 'http://[2001:db8::1]:3300', 'http://localhost.url-marker.test', 'http://0.0.0.0:3300']) {
      expect(() => load(url), url).toThrow(new Error(MESSAGE));
    }
    for (const url of ['https://url-marker.test', 'https://10.0.0.5:3300', 'http://127.0.0.1:3300', 'http://127.1:3300', 'http://localhost:3300', 'http://[::1]:3300']) {
      expect(() => load(url), url).not.toThrow();
    }
  });
});
