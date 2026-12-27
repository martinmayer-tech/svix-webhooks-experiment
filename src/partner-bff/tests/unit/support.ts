import type { FastifyInstance, InjectOptions } from 'fastify';

export const SIGN_IN_TOKEN = 'bff-sign-in-token-test-value-0123456789';

/** Makes `inject` send the sign-in token, unless the call sets its own authorization header. */
export function signedIn(app: FastifyInstance): FastifyInstance {
  const send = app.inject.bind(app) as (options: InjectOptions) => ReturnType<typeof app.inject>;
  app.inject = ((options: InjectOptions) =>
    send({ ...options, headers: { authorization: `Bearer ${SIGN_IN_TOKEN}`, ...options.headers } })) as typeof app.inject;
  return app;
}
