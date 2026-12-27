import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorEnvelope } from './errors.js';
import { callerAddress, type Limiter, RATE_LIMITED } from './rate-limit.js';

const API_PREFIX = '/api/v1/';

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/** Compare digests, so the check takes the same time whatever the key length. */
export function isValidKey(candidate: string | undefined, keys: readonly string[]): boolean {
  if (candidate === undefined) {
    return false;
  }
  const candidateDigest = digest(candidate);
  // Check every key, with no early exit, so timing does not reveal which key matched.
  return keys.reduce((found, key) => timingSafeEqual(candidateDigest, digest(key)) || found, false);
}

/** True when the request targets the key-protected API, judged on the matched route. */
function requiresKey(request: FastifyRequest): boolean {
  const pattern = request.routeOptions.url;
  if (pattern !== undefined) {
    return pattern.startsWith(API_PREFIX);
  }
  // No route matched. Decode the path so an unknown /api/v1/ path still gets 401 before 404.
  const rawPath = request.url.split('?')[0] ?? '';
  try {
    return decodeURIComponent(rawPath).startsWith(API_PREFIX);
  } catch {
    return false;
  }
}

/** The limits the key check applies: wrong keys per address, and requests per key. */
export interface KeyLimits {
  failures: Limiter;
  requests: Limiter;
}

export function sendRateLimited(reply: FastifyReply, waitSeconds: number): FastifyReply {
  return reply
    .code(429)
    .header('retry-after', waitSeconds)
    .send(errorEnvelope(RATE_LIMITED.code, RATE_LIMITED.message));
}

export function createAuthHook(keys: readonly string[], limits: KeyLimits) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!requiresKey(request)) {
      return;
    }
    // A blocked address gets no judgement, so a right guess looks the same as a wrong one (ADR-0045).
    const address = callerAddress(request.ip);
    const blocked = limits.failures.blocked(address);
    if (blocked > 0) {
      await sendRateLimited(reply, blocked);
      return;
    }
    const header = request.headers['x-api-key'];
    const key = typeof header === 'string' ? header : undefined;
    if (key === undefined || !isValidKey(key, keys)) {
      // A request with no key guesses nothing, and any web page can send one, so it never counts (ADR-0045).
      if (key !== undefined) limits.failures.take(address);
      await reply
        .code(401)
        .send(errorEnvelope('UNAUTHORIZED', 'The API key is missing or wrong.'));
      return;
    }
    // The count is held under the digest, so the limiter never keeps a key.
    const wait = limits.requests.take(digest(key).toString('hex'));
    if (wait > 0) {
      await sendRateLimited(reply, wait);
    }
  };
}
