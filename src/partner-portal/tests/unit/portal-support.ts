import type { FastifyInstance } from 'fastify';
import { Writable } from 'node:stream';

export const OPERATOR_TOKEN = 'operator-token-for-tests-0123456789abcdef';

export type LogLine = Record<string, unknown>;

/** Collects each JSON log line. */
export function lineStream(lines: LogLine[]): Writable {
  return new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const text of chunk.toString('utf8').split('\n')) if (text !== '') lines.push(JSON.parse(text) as LogLine);
      done();
    },
  });
}

/** Sends one call with a Bearer token. */
export function send(app: FastifyInstance, method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, token: string, payload?: object) {
  return app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, ...(payload === undefined ? {} : { payload }) });
}

export async function createPartner(app: FastifyInstance): Promise<{ id: string; token: string }> {
  return (await send(app, 'POST', '/v1/partners', OPERATOR_TOKEN, { name: 'Acme' })).json();
}
