import { randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';

describe('nfr-003-log-privacy: the logs hold no customer data', () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('a customer create logs the request but not its name or email', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const apiKey = randomUUID();
    app = await buildApp({ apiKeys: [apiKey], logger: { stream } });

    const email = `private-${randomUUID()}@example.com`;
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers: { 'x-api-key': apiKey },
      payload: { partnerId: 'app_2test', name: 'Private Person', email },
    });

    expect(created.statusCode).toBe(201);
    const log = lines.join('');
    // Guard against a check that passes because nothing logged.
    expect(log).toContain('/api/v1/customers');
    expect(log).not.toContain(email);
    expect(log).not.toContain('Private Person');
    expect(log).not.toContain(apiKey);
  });
});
