// REQ-2106: no cache keeps a token or a signing secret, and the page policy has no gap.

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream } from './fake-svix.js';
import { createPartner, OPERATOR_TOKEN, send } from './portal-support.js';

let app: FastifyInstance;

beforeEach(() => {
  app = buildApp({ svix: createFakeSvix(), operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream() });
});
afterEach(() => app.close());

describe('req-2106-safe-replies: AC-1 each secret reply carries no-store', () => {
  it('covers onboarding, a reissue, and a signing secret read', async () => {
    const onboarding = await send(app, 'POST', '/v1/partners', OPERATOR_TOKEN, { name: 'Acme' });
    const { id, token } = onboarding.json<{ id: string; token: string }>();
    const payload = { url: 'https://hooks.example.com/', auth: { type: 'none' } };
    const endpoint = (await send(app, 'POST', '/v1/endpoints', token, payload)).json<{ id: string }>();
    const secret = await send(app, 'GET', `/v1/endpoints/${endpoint.id}/secret`, token);
    const reissue = await send(app, 'POST', `/v1/partners/${id}/token`, OPERATOR_TOKEN);
    for (const reply of [onboarding, secret, reissue]) {
      expect(reply.statusCode).toBeLessThan(300);
      expect(reply.headers['cache-control']).toBe('no-store');
    }
  });

  it('keeps partner data out of a cache too', async () => {
    const { token } = await createPartner(app);
    expect((await send(app, 'GET', '/v1/endpoints', token)).headers['cache-control']).toBe('no-store');
  });
});

describe('req-2106-safe-replies: AC-2 the page policy names each source', () => {
  it.each(['/', '/app.js'])('sends the whole policy with %s', async (url) => {
    const reply = await app.inject({ method: 'GET', url });
    expect(reply.headers['content-security-policy']).toBe(
      "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
  });
});
