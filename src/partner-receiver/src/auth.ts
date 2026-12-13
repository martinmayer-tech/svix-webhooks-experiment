import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { ReceiverSettings } from './settings.js';

// RFC 9110 makes the scheme name case-insensitive.
const BEARER_PATTERN = /^Bearer +(\S+) *$/i;
const BASIC_PATTERN = /^Basic +(\S+) *$/i;

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Compares SHA-256 digests of both values in constant time, so unequal lengths do not leak. */
export function sameValue(candidate: string, expected: string): boolean {
  return timingSafeEqual(digest(candidate), digest(expected));
}

function singleHeader(headers: IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name.toLowerCase()];
  return typeof value === 'string' ? value : undefined;
}

function bearerOf(headers: IncomingHttpHeaders): string | undefined {
  const match = BEARER_PATTERN.exec(singleHeader(headers, 'authorization') ?? '');
  return match?.[1];
}

function basicPairOf(headers: IncomingHttpHeaders): { username: string; password: string } | undefined {
  const match = BASIC_PATTERN.exec(singleHeader(headers, 'authorization') ?? '');
  if (match?.[1] === undefined) return undefined;
  const pair = Buffer.from(match[1], 'base64').toString('utf8');
  const separator = pair.indexOf(':');
  if (separator === -1) return undefined;
  return { username: pair.slice(0, separator), password: pair.slice(separator + 1) };
}

/** Checks the endpoint auth header of a Svix delivery for the configured auth type. */
export function deliveryAuthOk(settings: ReceiverSettings, headers: IncomingHttpHeaders): boolean {
  switch (settings.authType) {
    case 'none':
      return true;
    case 'bearer': {
      const token = bearerOf(headers);
      return token !== undefined && settings.authToken !== undefined && sameValue(token, settings.authToken);
    }
    case 'apiKey': {
      const key = singleHeader(headers, settings.apiKeyHeader);
      return key !== undefined && settings.apiKey !== undefined && sameValue(key, settings.apiKey);
    }
    case 'basic': {
      const pair = basicPairOf(headers);
      if (pair === undefined || settings.basicUsername === undefined || settings.basicPassword === undefined) {
        return false;
      }
      // Both comparisons run, so a wrong username does not skip the password check.
      const userOk = sameValue(pair.username, settings.basicUsername);
      const passOk = sameValue(pair.password, settings.basicPassword);
      return userOk && passOk;
    }
  }
}

/** Checks the read token of a read call: `Authorization: Bearer {RECEIVER_READ_TOKEN}`. */
export function readTokenOk(readToken: string, headers: IncomingHttpHeaders): boolean {
  const token = bearerOf(headers);
  return token !== undefined && sameValue(token, readToken);
}

export { singleHeader };
