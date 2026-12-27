// REQ-1504: a HOST that the site can never use stops the start with one line that never holds the value.

import { spawnSync } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadSettings } from '../../src/settings.js';
import { certificateFiles } from './certificates.js';

const SITE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const SITE_BFF_URL = 'http://127.0.0.1:3400';
const HOST_MESSAGE = 'HOST must be an IP address or a host name.';

/** Starts the site with only the given values and PATH, and waits for it to exit. */
function start(env: Record<string, string>): { code: number | null; output: string } {
  const result = spawnSync(TSX_BIN, ['src/server.ts'], {
    cwd: SITE_ROOT,
    env: { PATH: process.env['PATH'] ?? '', SITE_BFF_URL, ...env },
    encoding: 'utf8',
    timeout: 20_000,
  });
  return { code: result.status, output: `${result.stdout}${result.stderr}`.trim() };
}

describe('req-1504-settings-that-can-work', () => {
  it('req-1504-settings-that-can-work: AC-1 a HOST of another form gives the fixed message', () => {
    for (const host of ['user:pw-marker@127.0.0.1', 'http://pw-marker', 'pw-marker/path', 'pw marker', '[::1]', 'pw-marker:80']) {
      expect(() => loadSettings({ SITE_BFF_URL, HOST: host }), host).toThrow(new Error(HOST_MESSAGE));
    }
  });

  it('req-1504-settings-that-can-work: AC-1 an IP address or a host name loads, and an empty HOST means loopback', () => {
    for (const host of ['0.0.0.0', '::', '::1', 'localhost', 'my_host', 'partner-site', 'site.example.test']) {
      expect(loadSettings({ SITE_BFF_URL, HOST: host }).host, host).toBe(host);
    }
    expect(loadSettings({ SITE_BFF_URL, HOST: '' }).host).toBe('127.0.0.1');
    expect(loadSettings({ SITE_BFF_URL }).host).toBe('127.0.0.1');
  });

  it('req-1504-settings-that-can-work: AC-1 a start with a bad HOST exits 1 with the one line', () => {
    expect(start({ PORT: '3999', HOST: 'user:pw-marker@127.0.0.1' })).toEqual({ code: 1, output: HOST_MESSAGE });
  }, 30_000);

  it('req-1504-settings-that-can-work: AC-1 a HOST that does not resolve exits 1 with the call and code only', () => {
    const { code, output } = start({ PORT: '3999', HOST: 'host-marker.invalid', ...certificateFiles() });
    expect(code).toBe(1);
    expect(output).not.toContain('host-marker');
    expect(output).toMatch(/^Partner site failed to start: getaddrinfo E[A-Z_]+$/);
  }, 30_000);

  it('req-1504-settings-that-can-work: AC-1 a port in use exits 1 with the call and code only', async () => {
    const holder = createServer();
    await new Promise<void>((resolve) => holder.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = holder.address() as AddressInfo;
      expect(start({ PORT: String(port) })).toEqual({
        code: 1,
        output: 'Partner site failed to start: listen EADDRINUSE',
      });
    } finally {
      await new Promise((resolve) => holder.close(resolve));
    }
  }, 30_000);
});
