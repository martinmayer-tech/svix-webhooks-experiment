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

export function createAuthHook(keys: readonly string[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const path = request.url.split('?')[0] ?? '';
    if (!path.startsWith(API_PREFIX)) {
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
