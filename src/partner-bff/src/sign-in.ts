// The sign-in token check (ADR-0046).
import { createHash, timingSafeEqual } from 'node:crypto';

// RFC 9110 makes the scheme name case-insensitive.
const BEARER_PATTERN = /^Bearer +(\S+) *$/i;

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Compares SHA-256 digests in constant time, so unequal lengths do not leak. */
export function hasSignInToken(authorization: string | undefined, expected: string): boolean {
  const sent = BEARER_PATTERN.exec(authorization ?? '')?.[1];
  return sent !== undefined && timingSafeEqual(digest(sent), digest(expected));
}
