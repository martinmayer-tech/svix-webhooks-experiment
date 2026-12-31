import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorEnvelope } from './errors.js';
import { digest, partnerScope, setCaller, type FindCaller } from './keys.js';
import { callerAddress, type Limiter, RATE_LIMITED } from './rate-limit.js';

const API_PREFIX = '/api/v1/';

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

/** The routes whose records belong to one partner. */
const OWNED_ROUTES = ['/api/v1/customers', '/api/v1/orders'];

/**
 * Refuses a partner key on each write outside its own records, so the shared catalogue stays with the
 * operator (ADR-0054). A route that no one has named yet is refused too.
 */
export async function refuseCatalogueWrite(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!requiresKey(request) || request.method === 'GET' || request.method === 'HEAD') return;
  const route = request.routeOptions.url ?? '';
  const owned = OWNED_ROUTES.some((prefix) => route === prefix || route.startsWith(`${prefix}/`));
  if (!owned && partnerScope(request) !== undefined) {
    await reply.code(403).send(errorEnvelope('FORBIDDEN', 'A partner key cannot change the catalogue.'));
  }
}

export function createAuthHook(findCaller: FindCaller, limits: KeyLimits) {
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
    const caller = key === undefined ? undefined : findCaller(key);
    if (key === undefined || caller === undefined) {
      // A request with no key guesses nothing, and any web page can send one, so it never counts (ADR-0045).
      if (key !== undefined) limits.failures.take(address);
      await reply
        .code(401)
        .send(errorEnvelope('UNAUTHORIZED', 'The API key is missing or wrong.'));
      return;
    }
    setCaller(request, caller);
    // The count is held under the digest, so the limiter never keeps a key.
    const wait = limits.requests.take(digest(key).toString('hex'));
    if (wait > 0) {
      await sendRateLimited(reply, wait);
    }
  };
}
