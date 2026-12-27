// REQ-1803: no secret leaves for a remote host in clear text (ADR-0047).
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { loadDispatcherSettings } from '../../src/settings.js';
import { createSvixApis } from '../../src/svix-api.js';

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

  it('AC-2: a redirect from Svix fails the call, and the second host gets no request', async () => {
    let calls = 0;
    const second = createServer((_request, response) => {
      calls += 1;
      response.end('{}');
    }).listen(0, '127.0.0.1');
    await once(second, 'listening');
    const location = `http://127.0.0.1:${(second.address() as AddressInfo).port}/`;
    const svix = createServer((_request, response) => response.writeHead(307, { location }).end()).listen(0, '127.0.0.1');
    await once(svix, 'listening');
    const url = `http://127.0.0.1:${(svix.address() as AddressInfo).port}`;

    await expect(createSvixApis(url, 'svix-token-for-tests').messages.createMessage('app_1', { eventType: 'order.created', eventId: 'e1', payload: { id: 'e1', type: 'order.created', occurredAt: '2026-01-01T00:00:00Z', data: {} } }, 'key-1')).rejects.toThrow();
    expect(calls).toBe(0);
    second.close();
    svix.close();
  });

  it.each(['SQS_QUEUE_URL', 'SQS_ENDPOINT'])('AC-1: refuses http to a remote host in %s', (name) => {
    const load = (url: string) => loadDispatcherSettings({ ...ENV, SVIX_SERVER_URL: 'https://svix.test', [name]: url });
    expect(() => load('http://url-marker.test/1/q')).toThrow(new Error(`${name} must use https unless its host is a loopback address.`));
    expect(() => load('https://url-marker.test/1/q')).not.toThrow();
    expect(() => load('http://127.0.0.1:4566/1/q')).not.toThrow();
  });
});
