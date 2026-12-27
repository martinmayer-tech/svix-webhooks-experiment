import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { ReceiverSettings } from './settings.js';

// RFC 9110 makes the scheme name case-insensitive.
const BEARER_PATTERN = /^Bearer +(\S+) *$/i;
const BASIC_PATTERN = /^Basic +(\S+) *$/i;

interface BasicPair {
  username: string;
  password: string;
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Compares SHA-256 digests of both values in constant time, so unequal lengths do not leak. */
export function sameValue(candidate: string, expected: string): boolean {
  return timingSafeEqual(digest(candidate), digest(expected));
}

/** True only when a value was sent, a value is configured, and the two match. */
function sentAndSame(sent: string | undefined, expected: string | undefined): boolean {
  return sent !== undefined && expected !== undefined && sameValue(sent, expected);
}

/** Reads one header by name, case-insensitive. A repeated or absent header gives undefined. */
export function singleHeader(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name.toLowerCase()];
  return typeof value === 'string' ? value : undefined;
}

function authorizationCredential(headers: IncomingHttpHeaders, scheme: RegExp): string | undefined {
  return scheme.exec(singleHeader(headers, 'authorization') ?? '')?.[1];
}

function basicPairOf(headers: IncomingHttpHeaders): BasicPair | undefined {
  const credential = authorizationCredential(headers, BASIC_PATTERN);
  if (credential === undefined) return undefined;
  const pair = Buffer.from(credential, 'base64').toString('utf8');
  // The username holds no colon (RFC 7617), so the first colon splits the pair.
  const separator = pair.indexOf(':');
  if (separator === -1) return undefined;
  return { username: pair.slice(0, separator), password: pair.slice(separator + 1) };
}

function basicAuthOk(settings: ReceiverSettings, headers: IncomingHttpHeaders): boolean {
  const pair = basicPairOf(headers);
  // Both comparisons run, so a wrong username does not skip the password check.
  const userOk = sentAndSame(pair?.username, settings.basicUsername);
  const passOk = sentAndSame(pair?.password, settings.basicPassword);
  return userOk && passOk;
}

/** Checks the endpoint auth header of a Svix delivery for the configured auth option. */
export function deliveryAuthOk(settings: ReceiverSettings, headers: IncomingHttpHeaders): boolean {
  switch (settings.authType) {
    case 'none':
      return true;
    case 'bearer':
      return sentAndSame(authorizationCredential(headers, BEARER_PATTERN), settings.authToken);
    case 'apiKey':
      return sentAndSame(singleHeader(headers, settings.apiKeyHeader), settings.apiKey);
    case 'basic':
      return basicAuthOk(settings, headers);
  }
}

/** True when the call sends a bearer token, right or wrong. */
export function sendsBearerToken(headers: IncomingHttpHeaders): boolean {
  return authorizationCredential(headers, BEARER_PATTERN) !== undefined;
}

/** Checks the read token of a read call: `Authorization: Bearer {RECEIVER_READ_TOKEN}`. */
export function readTokenOk(readToken: string, headers: IncomingHttpHeaders): boolean {
  return sentAndSame(authorizationCredential(headers, BEARER_PATTERN), readToken);
}
