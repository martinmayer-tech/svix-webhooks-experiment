// REQ-1801, REQ-1802: the shared TLS module, checked once here for all six copies (ADR-0047).
import { once } from 'node:events';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { connect, type AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { connect as connectTls, type ConnectionOptions } from 'node:tls';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import { announceTls, isLoopback, tlsSettings } from '../../src/tls.js';
import { certificateFiles, type CertificateFiles } from './certificates.js';

const COPIES = ['core-api', 'webhook-dispatcher', 'partner-portal', 'partner-receiver', 'partner-bff', 'partner-site'];
const NO_PAIR = 'HOST must be a loopback address unless TLS_CERT_FILE and TLS_KEY_FILE are set.';
const BAD_PAIR = 'TLS_CERT_FILE and TLS_KEY_FILE must hold a matching PEM certificate and key, with no passphrase.';
const HEALTH = 'GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n';

const apps: FastifyInstance[] = [];
afterEach(async () => {
  vi.useRealTimers();
  process.removeAllListeners('SIGHUP');
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function serve(files: CertificateFiles) {
  const lines: string[] = [];
  const stream = new Writable({ write: (chunk: Buffer, _encoding, done) => (lines.push(chunk.toString()), done()) });
  const tls = tlsSettings({ ...files }, '0.0.0.0');
  const app = await buildApp({ apiKeys: ['key'], tls, logger: { stream } });
  apps.push(app);
  announceTls(app, tls);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = app.server.address() as AddressInfo;
  const open = (options: ConnectionOptions = {}) =>
    connectTls({ port, host: '127.0.0.1', rejectUnauthorized: false, ...options });
  const serial = async () => {
    const socket = open();
    await once(socket, 'secureConnect');
    const { serialNumber } = socket.getPeerCertificate();
    socket.destroy();
    return serialNumber;
  };
  return { app, port, open, serial, log: () => lines.join('') };
}

const replace = (files: CertificateFiles, renewed: CertificateFiles) => {
  copyFileSync(renewed.TLS_CERT_FILE, files.TLS_CERT_FILE);
  copyFileSync(renewed.TLS_KEY_FILE, files.TLS_KEY_FILE);
};

describe('test-req-1802-https-service', () => {
  it('REQ-1801 AC-1: only a loopback HOST starts with no certificate', () => {
    for (const host of ['127.0.0.1', '127.8.9.1', '::1', '0:0:0:0:0:0:0:1', '::ffff:127.0.0.1', 'localhost', 'LOCALHOST', '[::1]']) {
      expect(isLoopback(host), host).toBe(true);
      expect(tlsSettings({ TLS_CERT_FILE: '', TLS_KEY_FILE: '' }, host), host).toBeUndefined();
    }
    for (const host of ['0.0.0.0', '::', '10.0.0.5', '128.0.0.1', '::2', '::ffff:10.0.0.5', 'api.example.test', 'localhost.example.test', '127.0.0.1.example.test']) {
      expect(() => tlsSettings({}, host), host).toThrow(new Error(NO_PAIR));
    }
  });

  it('REQ-1801 AC-2: a pair that cannot work stops the start, and no error holds a path or content', () => {
    const files = certificateFiles();
    const other = certificateFiles();
    const notPem = `${files.TLS_CERT_FILE}.txt`;
    writeFileSync(notPem, 'content-marker');
    const cases: [Partial<CertificateFiles>, string][] = [
      [{ TLS_CERT_FILE: files.TLS_CERT_FILE }, 'TLS_KEY_FILE is not set, but TLS_CERT_FILE is.'],
      [{ TLS_KEY_FILE: files.TLS_KEY_FILE }, 'TLS_CERT_FILE is not set, but TLS_KEY_FILE is.'],
      [{ ...files, TLS_CERT_FILE: '/no/such/path-marker' }, 'TLS_CERT_FILE names a file that the service cannot read.'],
      [{ ...files, TLS_KEY_FILE: '/no/such/path-marker' }, 'TLS_KEY_FILE names a file that the service cannot read.'],
      [{ ...files, TLS_CERT_FILE: notPem }, BAD_PAIR],
      [{ ...files, TLS_KEY_FILE: notPem }, BAD_PAIR],
      [{ ...files, TLS_KEY_FILE: other.TLS_KEY_FILE }, BAD_PAIR],
    ];
    for (const [env, message] of cases) {
      // A loopback HOST does not hide a bad pair.
      expect(() => tlsSettings({ ...env }, '127.0.0.1')).toThrow(new Error(message));
    }

    const threeDays = 3 * 24 * 60 * 60 * 1000;
    for (const shift of [threeDays, -threeDays]) {
      vi.useFakeTimers({ now: Date.now() + shift, toFake: ['Date'] });
      expect(() => tlsSettings({ ...files }, '127.0.0.1')).toThrow(new Error('TLS_CERT_FILE holds a certificate that is not valid at this time.'));
      vi.useRealTimers();
    }
  });

  it('REQ-1802 AC-1: serves the contract over TLS 1.2 and 1.3 only', async () => {
    const { open, port, log } = await serve(certificateFiles());
    for (const version of ['TLSv1.2', 'TLSv1.3'] as const) {
      const socket = open({ minVersion: version, maxVersion: version });
      socket.write(HEALTH);
      expect(await text(socket), version).toMatch(/^HTTP\/1\.1 200 [^]*"status":"ok"/);
    }
    const noHost = open();
    noHost.write('GET /health HTTP/1.1\r\n\r\n');
    expect(await text(noHost)).toMatch(/^HTTP\/1\.1 400 [^]*"VALIDATION_ERROR"/);

    const old = open({ minVersion: 'TLSv1.1', maxVersion: 'TLSv1.1', ciphers: 'DEFAULT@SECLEVEL=0' });
    await expect(once(old, 'secureConnect')).rejects.toThrow();
    const plain = connect(port, '127.0.0.1');
    plain.write(HEALTH);
    expect(await text(plain).catch(() => '')).not.toContain('200');
    expect(log()).toMatch(/"certificateExpiresAt":"\d{4}-/);
  });

  it('REQ-1802 AC-2: SIGHUP renews the pair, an open socket still works, and a bad pair changes nothing', async () => {
    const files = certificateFiles();
    const { open, serial, log } = await serve(files);
    const before = await serial();
    const held = open();
    await once(held, 'secureConnect');

    replace(files, certificateFiles());
    process.emit('SIGHUP');
    const after = await serial();
    expect(after).not.toBe(before);
    held.write(HEALTH);
    expect(await text(held)).toContain('"status":"ok"');

    writeFileSync(files.TLS_KEY_FILE, 'content-marker');
    process.emit('SIGHUP');
    expect(await serial()).toBe(after);
    expect(log()).toContain(BAD_PAIR);
    expect(log()).not.toMatch(/content-marker|tls-pair-marker|PRIVATE KEY/);
  });

  it('REQ-1802 AC-3: a stop closes a socket that never starts TLS, and one with no request', async () => {
    const { app, port, open } = await serve(certificateFiles());
    const silent = connect(port, '127.0.0.1');
    const idle = open();
    await Promise.all([once(silent, 'connect'), once(idle, 'secureConnect')]);
    const closed = Promise.all([once(silent, 'close'), once(idle, 'close')]);
    silent.resume();
    idle.resume();
    const start = performance.now();
    await app.close();
    await closed;
    expect(performance.now() - start).toBeLessThan(2000);
    // Without a listener, a SIGHUP late in a stop would end the process before its last work.
    expect(process.listenerCount('SIGHUP')).toBe(1);
  });

  it('REQ-1802 AC-2: a SIGHUP before the listen call has a handler, so it does not end the process', async () => {
    const files = certificateFiles();
    const tls = tlsSettings({ ...files }, '0.0.0.0');
    const app = await buildApp({ apiKeys: ['key'], tls, logger: false });
    apps.push(app);
    announceTls(app, tls);
    expect(process.listenerCount('SIGHUP')).toBe(1);
    expect(() => process.emit('SIGHUP')).not.toThrow();
  });

  it.each(['src/tls.ts', 'src/stop-rule.ts', 'tests/unit/certificates.ts'])('keeps the six copies of %s the same', (file) => {
    const texts = COPIES.map((id) => readFileSync(fileURLToPath(new URL(`../../../${id}/${file}`, import.meta.url)), 'utf8'));
    expect(new Set(texts).size).toBe(1);
  });
});
