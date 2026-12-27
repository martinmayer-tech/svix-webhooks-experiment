// REQ-1803: no secret leaves for a remote host in clear text (ADR-0047).
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { loadPortalSettings } from '../../src/settings.js';
import { createPortalSvix } from '../../src/svix-api.js';

const ENV = { SVIX_AUTH_TOKEN: 'svix-token-for-tests', PORTAL_OPERATOR_TOKEN: 'o'.repeat(32) };
const MESSAGE = 'SVIX_SERVER_URL must use https unless its host is a loopback address.';

describe('test-req-1803-outbound-check', () => {
  it('AC-1: refuses http to a remote host, and takes https to any host and http to loopback', () => {
    const load = (url: string) => loadPortalSettings({ ...ENV, SVIX_SERVER_URL: url });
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

    await expect(createPortalSvix(url, 'svix-token-for-tests').createApplication('Partner', {}, 'uid-1')).rejects.toThrow();
    expect(calls).toBe(0);
    second.close();
    svix.close();
  });
});
