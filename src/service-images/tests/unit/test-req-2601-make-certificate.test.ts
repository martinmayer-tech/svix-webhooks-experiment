// REQ-2601: a task makes its own certificate when it starts (ADR-0062).
import { X509Certificate } from 'node:crypto';
import { createServer, request } from 'node:https';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { makeCertificate } from '../../src/make-certificate.js';

const DAY_MS = 86_400_000;

describe('test-req-2601-make-certificate', () => {
  let server: ReturnType<typeof createServer> | undefined;
  afterEach(() => server?.close());

  it('AC-1: makes a pair that names the loopback hosts only, and signs itself', () => {
    const { cert, key } = makeCertificate();
    const read = new X509Certificate(cert);
    expect(read.subject).toBe('CN=container');
    expect(read.issuer).toBe('CN=container');
    expect(read.subjectAltName).toBe('DNS:localhost, IP Address:127.0.0.1');
    expect(read.verify(read.publicKey)).toBe(true);
    expect(read.publicKey.asymmetricKeyDetails?.namedCurve).toBe('prime256v1');
    expect(Date.parse(read.validFrom)).toBeLessThan(Date.now());
    expect(Date.parse(read.validTo)).toBeGreaterThan(Date.now() + 365 * DAY_MS);
    expect(key).toContain('BEGIN PRIVATE KEY');
    expect(makeCertificate().key).not.toBe(key);
  });

  it('AC-1: every serial number is a positive integer in its shortest form', () => {
    for (let count = 0; count < 300; count += 1) {
      const serial = new X509Certificate(makeCertificate().cert).serialNumber;
      expect(serial).toMatch(/^[0-7][0-9A-F]+$/);
    }
  });

  it('AC-1: a client that trusts the certificate reads a page over TLS', async () => {
    const pair = makeCertificate();
    server = createServer(pair, (_request, response) => response.end('ok'));
    await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const read = (ca?: string) =>
      new Promise<string>((resolve) => {
        request({ host: '127.0.0.1', port, ca, agent: false }, (reply) => resolve(String(reply.statusCode)))
          .on('error', (error: NodeJS.ErrnoException) => resolve(String(error.code)))
          .end();
      });
    expect(await read(pair.cert)).toBe('200');
    expect(await read()).toBe('DEPTH_ZERO_SELF_SIGNED_CERT');
  });
});
