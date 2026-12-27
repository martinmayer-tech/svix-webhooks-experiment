// REQ-2107 (BFF part): a request line names the route template, never what the caller sent.

import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const MARKER = 'MARKER1234';
let app: FastifyInstance | undefined;
afterEach(() => app?.close());

describe('req-2107-quiet-logs: AC-1 no BFF line holds the path or query of a request', () => {
  it.each([
    [`/v1/webhooks/${MARKER}?token=${MARKER}`, '/v1/webhooks/:id'],
    [`/${MARKER}?token=${MARKER}`, undefined],
    [`/%E0%A4%A${MARKER}`, undefined],
  ])('logs %s with the template only', async (url, template) => {
    let text = '';
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        text += chunk.toString('utf8');
        done();
      },
    });
    const settings = loadSettings({
      RECEIVER_URL: 'https://receiver.test:3300',
      RECEIVER_READ_TOKEN: 'bff-read-token-test-value-0123456789',
      BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
    });
    app = signedIn(
      buildApp({ settings, logger: { level: 'info', stream }, fetch: async () => new Response('{}', { status: 404 }) }),
    );
    await app.inject({ method: 'GET', url, headers: { host: `${MARKER}.example` } });
    expect(text).not.toContain(MARKER);
    if (template !== undefined) expect(text).toContain(`"url":"${template}"`);
  });
});
