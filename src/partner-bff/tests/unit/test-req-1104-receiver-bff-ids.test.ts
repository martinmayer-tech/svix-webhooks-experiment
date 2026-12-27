// REQ-1104 (BFF part): the BFF checks `cursor` with the receiver's decode rule (ADR-0031),
// and a receiver 400 on a list call maps to 400 VALIDATION_ERROR, not 502.

import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const RECEIVER_URL = 'https://receiver.test:3300';
const VALID_CURSOR = 'eyJzIjoxfQ'; // {"s":1}

type FetchInput = string | URL | Request;

interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

interface FakeReceiver {
  fetch: (input: FetchInput) => Promise<Response>;
  calls: URL[];
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fakeReceiver(reply: () => Response): FakeReceiver {
  const calls: URL[] = [];
  const fetch = async (input: FetchInput): Promise<Response> => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push(new URL(href));
    return reply();
  };
  return { fetch, calls };
}

const emptyList = (): Response => json(200, { data: [], nextCursor: null, stats: { total: 0, byEventType: {} } });

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function startBff(receiver: FakeReceiver): FastifyInstance {
  const settings = loadSettings({ RECEIVER_URL, RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN });
  const app = signedIn(buildApp({ settings, fetch: receiver.fetch, logger: false }));
  openApps.push(app);
  return app;
}

const encode = (value: string): string => Buffer.from(value, 'utf8').toString('base64url');

describe('req-1104-receiver-bff-ids: AC-3 the BFF checks the cursor', () => {
  const BAD_CURSORS = [
    { label: 'abc, which is not JSON', cursor: 'abc' },
    { label: 'a cursor that decodes to { "s": 0 }', cursor: encode('{"s":0}') },
    { label: 'Y3Vyc29y, which decodes to cursor', cursor: 'Y3Vyc29y' },
    { label: 'a cursor with a character outside base64url', cursor: 'eyJzIjoxfQ.' },
    { label: 'a cursor that decodes to { "s": 1.5 }', cursor: encode('{"s":1.5}') },
    { label: 'a cursor that decodes to { "s": "1" }', cursor: encode('{"s":"1"}') },
    { label: 'a cursor that decodes to an array', cursor: encode('[1]') },
    { label: 'a cursor that decodes to an unsafe number', cursor: encode('{"s":9007199254740993}') },
  ];

  for (const bad of BAD_CURSORS) {
    it(`req-1104-receiver-bff-ids: ${bad.label} gives 400 VALIDATION_ERROR naming cursor, with no receiver call`, async () => {
      const receiver = fakeReceiver(emptyList);
      const app = startBff(receiver);

      const res = await app.inject({ method: 'GET', url: `/v1/webhooks?cursor=${encodeURIComponent(bad.cursor)}` });
      const body = res.json() as ErrorBody;

      expect(res.statusCode).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details?.map((detail) => detail.field)).toEqual(['cursor']);
      expect(res.body).not.toContain(bad.cursor);
      expect(receiver.calls).toHaveLength(0);
    });
  }

  it('req-1104-receiver-bff-ids: the valid cursor eyJzIjoxfQ passes through to the receiver', async () => {
    const receiver = fakeReceiver(emptyList);
    const app = startBff(receiver);

    const res = await app.inject({ method: 'GET', url: `/v1/webhooks?cursor=${VALID_CURSOR}` });

    expect(res.statusCode).toBe(200);
    expect(receiver.calls).toHaveLength(1);
    expect(receiver.calls[0]?.searchParams.get('cursor')).toBe(VALID_CURSOR);
  });

  it('req-1104-receiver-bff-ids: a receiver 400 on a list call gives 400 VALIDATION_ERROR, not 502', async () => {
    const receiver = fakeReceiver(() =>
      json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad cursor', details: [{ field: 'cursor', message: 'x' }] } }),
    );
    const app = startBff(receiver);

    const res = await app.inject({ method: 'GET', url: `/v1/webhooks?cursor=${VALID_CURSOR}` });
    const body = res.json() as ErrorBody;

    expect(res.statusCode).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body).not.toContain('bad cursor');
    expect(receiver.calls).toHaveLength(1);
  });

  it('req-1104-receiver-bff-ids: a receiver 400 on a read call stays 502 UPSTREAM_ERROR', async () => {
    const receiver = fakeReceiver(() => json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad' } }));
    const app = startBff(receiver);

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks/msg_1' });

    expect(res.statusCode).toBe(502);
    expect((res.json() as ErrorBody).error.code).toBe('UPSTREAM_ERROR');
  });
});

describe('req-1104-receiver-bff-ids: the BFF read route takes a 128-character id', () => {
  it('req-1104-receiver-bff-ids: a 128-character id reaches the receiver client, not 414', async () => {
    const receiver = fakeReceiver(() => json(404, { error: { code: 'NOT_FOUND', message: 'none' } }));
    const app = startBff(receiver);
    const id = 'a'.repeat(128);

    const res = await app.inject({ method: 'GET', url: `/v1/webhooks/${id}` });

    expect(res.statusCode).toBe(404);
    expect(receiver.calls).toHaveLength(1);
    expect(receiver.calls[0]?.pathname).toBe(`/v1/events/${id}`);
  });
});
