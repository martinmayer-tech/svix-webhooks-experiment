// REQ-2107 (portal part): a request line names the route template, never what the caller sent.

import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix } from './fake-svix.js';
import { lineStream, OPERATOR_TOKEN, type LogLine } from './portal-support.js';

const MARKER = 'MARKER1234';
let app: FastifyInstance | undefined;
afterEach(() => app?.close());

describe('req-2107-quiet-logs: AC-1 no portal line holds the path or query of a request', () => {
  it.each([
    [`/v1/endpoints/ep_${MARKER}?token=${MARKER}`, '/v1/endpoints/:endpointId'],
    [`/${MARKER}?token=${MARKER}`, undefined],
    [`/v1/endpoints/${MARKER.repeat(20)}`, undefined],
    [`/%E0%A4%A${MARKER}`, undefined],
  ])('logs %s with the template only', async (url, template) => {
    const lines: LogLine[] = [];
    app = buildApp({ svix: createFakeSvix(), operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: lineStream(lines) });
    await app.inject({ method: 'GET', url, headers: { authorization: 'Bearer no-token', host: `${MARKER}.example` } });
    expect(JSON.stringify(lines)).not.toContain(MARKER);
    const incoming = lines.find((line) => line['msg'] === 'incoming request');
    if (template !== undefined) expect(incoming?.['req']).toMatchObject({ method: 'GET', url: template });
  });
});
