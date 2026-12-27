// REQ-2102: text and header names that Svix refuses, or that a proxy may act on, get 400.

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

interface Reply {
  token?: string;
  error?: { details?: { field: string; message: string }[] };
}

const OPERATOR_TOKEN = 'operator-token-for-tests-0123456789abcdef';
const BAD_TEXT: [string, string][] = [
  ['U+0000', 'a\u0000b'],
  ['a line break', 'a\nb'],
  ['U+0085', 'a\u0085b'],
  ['a lone high surrogate', 'a\ud800b'],
  ['a lone low surrogate', 'a\udc00b'],
];

let app: FastifyInstance;
let svix: FakeSvix;

beforeEach(() => {
  svix = createFakeSvix();
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream() });
});
afterEach(() => app.close());

async function post(url: string, token: string, payload: object): Promise<{ status: number; body: Reply }> {
  const reply = await app.inject({
    method: 'POST',
    url,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: JSON.stringify(payload),
  });
  return { status: reply.statusCode, body: reply.json() };
}

async function partnerToken(): Promise<string> {
  return (await post('/v1/partners', OPERATOR_TOKEN, { name: 'Acme' })).body.token as string;
}

describe('req-2102-clean-input: AC-1 control characters and lone surrogates get 400', () => {
  it.each(BAD_TEXT)('refuses a partner name with %s', async (_label, name) => {
    const { status, body } = await post('/v1/partners', OPERATOR_TOKEN, { name });
    expect(status).toBe(400);
    expect(body.error?.details).toEqual([{ field: 'name', message: 'must not hold control characters or broken text' }]);
    expect(svix.createUids()).toEqual([]);
  });

  it.each(BAD_TEXT)('refuses a description with %s', async (_label, description) => {
    const token = await partnerToken();
    const { status, body } = await post('/v1/endpoints', token, {
      url: 'https://hooks.example.com/',
      description,
      auth: { type: 'none' },
    });
    expect(status).toBe(400);
    expect(body.error?.details).toEqual([
      { field: 'description', message: 'must not hold control characters or broken text' },
    ]);
  });

  it('refuses a URL with a lone surrogate, which the parser would replace', async () => {
    const token = await partnerToken();
    const { status, body } = await post('/v1/endpoints', token, {
      url: 'https://hooks.example.com/\ud800',
      auth: { type: 'none' },
    });
    expect(status).toBe(400);
    expect(body.error?.details?.[0]?.field).toBe('url');
  });

  it('accepts an emoji and accented text', async () => {
    expect((await post('/v1/partners', OPERATOR_TOKEN, { name: 'Café 🚀 株式会社' })).status).toBe(201);
  });
});

describe('req-2102-clean-input: AC-2 proxy and cookie headers are reserved', () => {
  it.each(['Cookie', 'FORWARDED', 'via', 'X-Real-IP', 'X-Forwarded-For', 'x-forwarded-host', 'X-Forwarded-Anything'])(
    'refuses %s as an API key header',
    async (headerName) => {
      const token = await partnerToken();
      const { status, body } = await post('/v1/endpoints', token, {
        url: 'https://hooks.example.com/',
        auth: { type: 'apiKey', headerName, key: 'k' },
      });
      expect(status).toBe(400);
      expect(body.error?.details).toEqual([{ field: 'auth.headerName', message: 'is reserved and cannot be used' }]);
    },
  );
});
