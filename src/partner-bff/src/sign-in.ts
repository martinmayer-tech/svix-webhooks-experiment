// The sign-in token check (ADR-0046).
import { createHash, timingSafeEqual } from 'node:crypto';

// RFC 9110 makes the scheme name case-insensitive.
const BEARER_PATTERN = /^Bearer +(\S+) *$/i;

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** The bearer token that the header holds, right or wrong. */
export function sentToken(authorization: string | undefined): string | undefined {
  return BEARER_PATTERN.exec(authorization ?? '')?.[1];
}

/** Compares SHA-256 digests in constant time, so unequal lengths do not leak. */
export function isSignInToken(sent: string, expected: string): boolean {
  return timingSafeEqual(digest(sent), digest(expected));
}
