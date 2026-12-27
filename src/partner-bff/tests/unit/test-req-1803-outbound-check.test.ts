// REQ-1803: no secret leaves for a remote host in clear text (ADR-0047).
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const ENV = { RECEIVER_READ_TOKEN: 'r'.repeat(32), BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN };
const MESSAGE = 'RECEIVER_URL must use https unless its host is a loopback address.';

describe('test-req-1803-outbound-check', () => {
  it('AC-1: refuses http to a remote host, and takes https to any host and http to loopback', () => {
    const load = (url: string) => loadSettings({ ...ENV, RECEIVER_URL: url });
    for (const url of ['http://url-marker.test:3300', 'HTTP://10.0.0.5', 'http://[2001:db8::1]:3300', 'http://localhost.url-marker.test', 'http://0.0.0.0:3300']) {
      expect(() => load(url), url).toThrow(new Error(MESSAGE));
    }
    for (const url of ['https://url-marker.test', 'https://10.0.0.5:3300', 'http://127.0.0.1:3300', 'http://127.1:3300', 'http://localhost:3300', 'http://[::1]:3300']) {
      expect(() => load(url), url).not.toThrow();
    }
  });

  it('AC-2: a redirect from the receiver gives 502, and the second host gets no request', async () => {
    let calls = 0;
    const second = createServer((_request, response) => {
      calls += 1;
      response.end();
    }).listen(0, '127.0.0.1');
    await once(second, 'listening');
    const target = `http://127.0.0.1:${(second.address() as AddressInfo).port}/v1/events`;
    const receiver = createServer((_request, response) => response.writeHead(307, { location: target }).end()).listen(0, '127.0.0.1');
    await once(receiver, 'listening');
    const url = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}`;
    const bff = signedIn(buildApp({ settings: loadSettings({ ...ENV, RECEIVER_URL: url }), logger: false }));

    expect((await bff.inject({ url: '/v1/summary' })).statusCode).toBe(502);
    expect(calls).toBe(0);
    await bff.close();
    second.close();
    receiver.close();
  });
});
