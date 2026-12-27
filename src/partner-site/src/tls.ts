// TLS and the start check (ADR-0047). Each service keeps its own copy, since no service imports another.
import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { ServerOptions } from 'node:http';
import type { Server as HttpsServer } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { createSecureContext } from 'node:tls';
import type { FastifyInstance } from 'fastify';

const MIN_VERSION = 'TLSv1.2';
/** A client that never finishes its handshake loses its socket after this long. */
const HANDSHAKE_TIMEOUT_MS = 10_000;

export interface TlsPair {
  cert: string;
  key: string;
  /** The end date of the certificate. */
  expiresAt: string;
}

export interface TlsSettings {
  pair: TlsPair;
  /** Reads both files again. A bad pair throws. */
  readAgain: () => TlsPair;
}

const LOOPBACK = new BlockList();
LOOPBACK.addSubnet('127.0.0.0', 8, 'ipv4');
LOOPBACK.addAddress('::1', 'ipv6');

/** True for an address that only this host can reach. An IPv6 address may carry URL brackets. */
export function isLoopback(host: string): boolean {
  const name = host.replace(/^\[(.*)\]$/, '$1');
  const family = isIP(name);
  if (family === 0) return name.toLowerCase() === 'localhost';
  return LOOPBACK.check(name, family === 4 ? 'ipv4' : 'ipv6');
}

function readPem(name: string, file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    throw new Error(`${name} names a file that the service cannot read.`);
  }
}

/** Reads and checks the pair. An error names the setting, and never the path or any content (ADR-0043). */
function readPair(certFile: string, keyFile: string): TlsPair {
  const cert = readPem('TLS_CERT_FILE', certFile);
  const key = readPem('TLS_KEY_FILE', keyFile);
  let parsed: X509Certificate;
  try {
    parsed = new X509Certificate(cert);
    createSecureContext({ cert, key, minVersion: MIN_VERSION });
  } catch {
    throw new Error('TLS_CERT_FILE and TLS_KEY_FILE must hold a matching PEM certificate and key, with no passphrase.');
  }
  const expires = new Date(parsed.validTo);
  if (expires.getTime() <= Date.now() || new Date(parsed.validFrom).getTime() > Date.now()) {
    throw new Error('TLS_CERT_FILE holds a certificate that is not valid at this time.');
  }
  return { cert, key, expiresAt: expires.toISOString() };
}

/** Refuses clear text to a remote host in the URL setting `name`. The error never holds the value. */
export function refuseClearText(name: string, url: URL): void {
  if (url.protocol === 'http:' && !isLoopback(url.hostname)) {
    throw new Error(`${name} must use https unless its host is a loopback address.`);
  }
}

/** Reads the TLS settings. With none, only a loopback `HOST` may start, so no service serves clear text to a network. */
export function tlsSettings(env: Record<string, string | undefined>, host: string): TlsSettings | undefined {
  const certFile = env['TLS_CERT_FILE'] ?? '';
  const keyFile = env['TLS_KEY_FILE'] ?? '';
  if (certFile === '' && keyFile === '') {
    if (isLoopback(host)) return undefined;
    throw new Error('HOST must be a loopback address unless TLS_CERT_FILE and TLS_KEY_FILE are set.');
  }
  if (certFile === '') throw new Error('TLS_CERT_FILE is not set, but TLS_KEY_FILE is.');
  if (keyFile === '') throw new Error('TLS_KEY_FILE is not set, but TLS_CERT_FILE is.');
  return { pair: readPair(certFile, keyFile), readAgain: () => readPair(certFile, keyFile) };
}

/**
 * The Fastify options for HTTP or HTTPS. Node's own check for a missing Host stays off in both, since
 * each app answers it (ADR-0039).
 */
export function serverOptions(tls: TlsSettings | undefined): { http: ServerOptions } {
  const http: ServerOptions = { requireHostHeader: false };
  if (tls === undefined) return { http };
  const { cert, key } = tls.pair;
  const https = { ...http, cert, key, minVersion: MIN_VERSION, handshakeTimeout: HANDSHAKE_TIMEOUT_MS };
  // Fastify gives an HTTPS app a type of its own. Both kinds serve the same routes, so the services use one.
  return { https } as unknown as { http: ServerOptions };
}

/**
 * Loads a renewed pair on SIGHUP, and logs the end date once the app listens. A bad pair leaves the old one in use.
 * Call it before `listen`. The handler stays until the process exits, because a SIGHUP with no handler ends it.
 */
export function announceTls(app: FastifyInstance, tls: TlsSettings | undefined): void {
  if (tls === undefined) return;
  app.addHook('onListen', async () => {
    app.log.info({ certificateExpiresAt: tls.pair.expiresAt }, 'TLS is on');
  });
  process.on('SIGHUP', () => {
    try {
      const { cert, key, expiresAt } = tls.readAgain();
      (app.server as unknown as HttpsServer).setSecureContext({ cert, key, minVersion: MIN_VERSION });
      app.log.info({ certificateExpiresAt: expiresAt }, 'TLS certificate reloaded');
    } catch (error) {
      app.log.error({ reason: (error as Error).message }, 'TLS certificate reload failed, so the old one stays in use');
    }
  });
}
