import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const PARTNER_TOKEN_PATTERN = /^pp\.(app_[A-Za-z0-9]{1,64})\.([A-Za-z0-9_-]{43})$/;
const HEX_DIGEST_PATTERN = /^(?:[0-9a-f]{2})+$/i;

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function sha256Hex(value: string): string {
  return digest(value).toString('hex');
}

/** Issues a partner token. Only the SHA-256 of the token is stored, never the token. */
export function issuePartnerToken(partnerId: string): {
  token: string;
  sha256: string;
} {
  const secret = randomBytes(32).toString('base64url');
  const token = `pp.${partnerId}.${secret}`;
  return { token, sha256: sha256Hex(token) };
}

/** Reads the partner id from a token. The check only looks at the shape, not the secret. */
export function parsePartnerToken(token: string): { partnerId: string } | undefined {
  const match = PARTNER_TOKEN_PATTERN.exec(token);
  const partnerId = match?.[1];
  return partnerId === undefined ? undefined : { partnerId };
}

/** Compares two hex digests in constant time. Non-hex or unequal lengths never match. */
export function digestsMatch(expectedHex: string, actualHex: string): boolean {
  if (!HEX_DIGEST_PATTERN.test(expectedHex) || !HEX_DIGEST_PATTERN.test(actualHex)) {
    return false;
  }
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = Buffer.from(actualHex, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** The hashes of tokens that a reissue wrote and did not confirm, oldest first (ADR-0051). */
function stagedHashes(metadata: Record<string, string>): string[] {
  return (metadata['stagedTokenSha256'] ?? '').split(' ').filter((hash) => hash !== '');
}

/** True when the token is the current one of the partner, or a staged one. */
export function isTokenOf(metadata: Record<string, string>, token: string): boolean {
  const actual = sha256Hex(token);
  return [metadata['tokenSha256'] ?? '', ...stagedHashes(metadata)].some((hash) => digestsMatch(hash, actual));
}

// Svix takes at most 4,096 bytes of metadata, and 20 hashes need 1,300.
const MAX_STAGED_HASHES = 20;

/**
 * Adds the next hash and keeps each one that may be in use. The portal cannot tell which staged token an
 * operator holds, so only a run of 20 faults in a row, undo included, can drop it (ADR-0051).
 */
export function withStagedHash(metadata: Record<string, string>, sha256: string): Record<string, string> {
  return { ...metadata, stagedTokenSha256: [...stagedHashes(metadata), sha256].slice(-MAX_STAGED_HASHES).join(' ') };
}

/** Compares a candidate token with the expected token. Both are hashed first, so the lengths match. */
export function tokensMatch(candidate: string, expected: string): boolean {
  return timingSafeEqual(digest(candidate), digest(expected));
}
