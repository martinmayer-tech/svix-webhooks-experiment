// REQ-1505: the portal reads a JSON body as strict UTF-8, and an empty JSON body as no body (ADR-0043).

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const UNREADABLE = { error: { code: 'VALIDATION_ERROR', message: 'The request cannot be read.' } };
const NAME = 'Ça va, Łódź 株式会社 😀';

let svix: FakeSvix;
let app: FastifyInstance;
let partner: { id: string; token: string };

beforeEach(async () => {
  svix = createFakeSvix();
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream() });
  const created = await send('POST', '/v1/partners', OPERATOR_TOKEN, '{"name":"First"}');
  partner = created.json() as { id: string; token: string };
});

afterEach(async () => {
  await app.close();
});

function send(method: 'POST' | 'PUT' | 'DELETE', url: string, token: string, payload?: string | Buffer, contentType = 'application/json') {
  return app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
    ...(payload === undefined ? {} : { payload }),
  });
}

const partnerNames = async () => (await svix.listApplications()).map((item) => item.name);

describe('req-1505-portal-request-bodies: text that is not UTF-8 gets 400', () => {
  it('AC-1: a Latin-1 partner name makes no partner, with or without a charset', async () => {
    const payload = Buffer.from('{"name":"Café"}', 'latin1');
    for (const type of ['application/json', 'application/json; charset=iso-8859-1']) {
      const reply = await send('POST', '/v1/partners', OPERATOR_TOKEN, payload, type);
      expect(reply.statusCode).toBe(400);
      expect(reply.json()).toEqual(UNREADABLE);
    }
    expect(await partnerNames()).toEqual(['First']);
  });

  it('AC-1: a Latin-1 endpoint description makes no endpoint', async () => {
    const payload = Buffer.from('{"url":"https://a.example/","description":"Café","auth":{"type":"none"}}', 'latin1');
    const reply = await send('POST', '/v1/endpoints', partner.token, payload);
    expect(reply.statusCode).toBe(400);
    expect(reply.json()).toEqual(UNREADABLE);
    expect(svix.endpointCount(partner.id)).toBe(0);
  });

  it('AC-1: a charset other than UTF-8 gets 400', async () => {
    const reply = await send('POST', '/v1/partners', OPERATOR_TOKEN, '{"name":"p"}', 'application/json; charset=utf-16');
    expect(reply.statusCode).toBe(400);
    expect(reply.json()).toEqual(UNREADABLE);
    expect(await partnerNames()).toEqual(['First']);
  });

  it('AC-1: a __proto__ key and a constructor key still get 400', async () => {
    for (const payload of ['{"name":"p","__proto__":{"x":1}}', '{"name":"p","constructor":{"prototype":{"x":1}}}']) {
      const reply = await send('POST', '/v1/partners', OPERATOR_TOKEN, payload);
      expect(reply.statusCode).toBe(400);
      expect(reply.json()).toEqual(UNREADABLE);
    }
  });
});

describe('req-1505-portal-request-bodies: a call with no body works', () => {
  it('AC-2: a token POST and an endpoint DELETE with a JSON content type and no body', async () => {
    const created = await send('POST', '/v1/endpoints', partner.token, '{"url":"https://a.example/","auth":{"type":"none"}}');
    const { id } = created.json() as { id: string };

    const deleted = await send('DELETE', `/v1/endpoints/${id}`, partner.token);
    expect(deleted.statusCode).toBe(204);
    expect(svix.endpointCount(partner.id)).toBe(0);

    const reissued = await send('POST', `/v1/partners/${partner.id}/token`, OPERATOR_TOKEN);
    expect(reissued.statusCode).toBe(200);
  });

  it('AC-3: a route that needs a body answers an empty one with 400 and its field details', async () => {
    const operator = await send('POST', '/v1/partners', OPERATOR_TOKEN);
    const endpoint = await send('POST', '/v1/endpoints', partner.token);
    for (const reply of [operator, endpoint]) {
      expect(reply.statusCode).toBe(400);
      expect(reply.json()).toMatchObject({
        error: { code: 'VALIDATION_ERROR', details: [{ field: 'body', message: 'must be an object' }] },
      });
    }
  });
});

describe('req-1505-portal-request-bodies: valid text stays as sent', () => {
  it.each(['application/json', 'application/json; charset="UTF-8"', 'application/json;charset=utf8', 'APPLICATION/JSON; Charset=Utf-8'])(
    'AC-3: %s keeps foreign letters',
    async (type) => {
      const reply = await send('POST', '/v1/partners', OPERATOR_TOKEN, JSON.stringify({ name: NAME }), type);
      expect(reply.statusCode).toBe(201);
      expect((reply.json() as { name: string }).name).toBe(NAME);
      expect(await partnerNames()).toEqual(['First', NAME]);
    },
  );
});
