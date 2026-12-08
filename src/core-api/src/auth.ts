import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorEnvelope } from './errors.js';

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

export function createAuthHook(keys: readonly string[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!requiresKey(request)) {
      return;
    }
    const header = request.headers['x-api-key'];
    if (!isValidKey(typeof header === 'string' ? header : undefined, keys)) {
      await reply
        .code(401)
        .send(errorEnvelope('UNAUTHORIZED', 'The API key is missing or wrong.'));
    }
  };
}
