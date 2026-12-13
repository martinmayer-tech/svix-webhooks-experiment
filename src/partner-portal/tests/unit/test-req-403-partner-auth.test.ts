import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const UNAUTHORIZED_MESSAGE = 'The token is missing or wrong.';
const UNKNOWN_SECRET = 'A'.repeat(43);

interface CreatedPartner {
  id: string;
  name: string;
  createdAt: string;
  token: string;
}

interface EndpointView {
  id: string;
  url: string;
  description: string;
  eventTypes: string[];
  auth: Record<string, string>;
  createdAt: string;
}

// The part of a partner token after the second dot.
function secretOf(token: string): string {
  return token.split('.').slice(2).join('.');
}

// Swaps the last character of a token for another visible character.
function withLastCharChanged(token: string): string {
  const last = token.slice(-1);
  return `${token.slice(0, -1)}${last === 'A' ? 'B' : 'A'}`;
}

function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

const operatorHeaders = bearer(OPERATOR_TOKEN);

let svix: FakeSvix;
let app: FastifyInstance;

beforeEach(() => {
  svix = createFakeSvix();
  app = buildApp({
    svix,
    operatorToken: OPERATOR_TOKEN,
    allowHttp: false,
    logStream: quietLogStream(),
  });
});

afterEach(async () => {
  await app.close();
});

async function createPartner(name = 'Acme'): Promise<CreatedPartner> {
  const res = await app.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: operatorHeaders,
    payload: { name },
  });
  expect(res.statusCode).toBe(201);
  return res.json() as CreatedPartner;
}

async function registerEndpoint(token: string, payload: Record<string, unknown>): Promise<EndpointView> {
  const res = await app.inject({
    method: 'POST',
    url: '/v1/endpoints',
    headers: bearer(token),
    payload,
  });
  expect(res.statusCode).toBe(201);
  return res.json() as EndpointView;
}

// A writable stream that keeps every chunk it receives.
function collectingStream(): { stream: Writable; text: () => string } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      chunks.push(chunk.toString());
      callback();
    },
  });
  return { stream, text: () => chunks.join('') };
}

describe('req-403-partner-auth: AC-1 missing or wrong token', () => {
  it('req-403-partner-auth: AC-1 GET /v1/endpoints with no token gets 401 UNAUTHORIZED', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/endpoints' });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({
      error: { code: 'UNAUTHORIZED', message: UNAUTHORIZED_MESSAGE },
    });
  });

  it('req-403-partner-auth: AC-1 GET /v1/endpoints with the token last character changed gets 401 UNAUTHORIZED', async () => {
    const partner = await createPartner('Acme');
    const valid = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partner.token),
    });
    const changed = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(withLastCharChanged(partner.token)),
    });

    expect(valid.statusCode).toBe(200);
    expect(changed.statusCode).toBe(401);
    expect(changed.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  const MALFORMED_HEADERS: { label: string; authorization: string }[] = [
    { label: 'a Basic header', authorization: 'Basic dTE6cDE=' },
    { label: 'a Bearer header with no token', authorization: 'Bearer' },
    { label: 'a Bearer header with an empty token', authorization: 'Bearer ' },
    { label: 'a Token scheme', authorization: `Token ${UNKNOWN_SECRET}` },
  ];

  for (const testCase of MALFORMED_HEADERS) {
    it(`req-403-partner-auth: AC-1 ${testCase.label} gets 401 UNAUTHORIZED`, async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/v1/endpoints',
        headers: { authorization: testCase.authorization },
      });

      expect(res.statusCode).toBe(401);
      expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    });
  }

  it('req-403-partner-auth: AC-1 a malformed token gets 401 UNAUTHORIZED', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer('pp.app_1.short'),
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-403-partner-auth: AC-1 a token for an unknown partner id gets 401 UNAUTHORIZED', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(`pp.app_999.${UNKNOWN_SECRET}`),
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-403-partner-auth: AC-1 a well-formed token for an application that is not a partner gets 401 UNAUTHORIZED', async () => {
    const internal = await svix.createApplication('internal', {
      kind: 'other',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(`pp.${internal.id}.${UNKNOWN_SECRET}`),
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-403-partner-auth: AC-1 a well-formed token with the wrong secret for a real partner gets 401 UNAUTHORIZED', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(`pp.${partner.id}.${UNKNOWN_SECRET}`),
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('req-403-partner-auth: an operator token gets 401 on partner routes', () => {
  it('req-403-partner-auth: the operator token on GET /v1/endpoints gets 401', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-403-partner-auth: the operator token on GET /v1/event-types gets 401', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/event-types',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-403-partner-auth: the operator token on POST /v1/endpoints gets 401 and creates no endpoint', async () => {
    const operator = await createPartner('Ops');

    const res = await app.inject({
      method: 'POST',
      url: '/v1/endpoints',
      headers: operatorHeaders,
      payload: { url: 'https://hooks.example.com/in', auth: { type: 'none' } },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(svix.endpointCount(operator.id)).toBe(0);
  });
});

describe('req-403-partner-auth: AC-2 isolation between partners', () => {
  let partnerA: CreatedPartner;
  let partnerB: CreatedPartner;
  let endpointA: EndpointView;
  let endpointB: EndpointView;

  beforeEach(async () => {
    partnerA = await createPartner('Acme');
    partnerB = await createPartner('Beta');
    endpointA = await registerEndpoint(partnerA.token, {
      url: 'https://hooks.acme.example/in',
      auth: { type: 'none' },
    });
    endpointB = await registerEndpoint(partnerB.token, {
      url: 'https://hooks.beta.example/in',
      auth: { type: 'bearer', token: 'bt-b' },
    });
  });

  it('req-403-partner-auth: AC-2 partner A reading the endpoint id of B gets 404 NOT_FOUND', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${endpointB.id}`,
      headers: bearer(partnerA.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-403-partner-auth: AC-2 partner A deleting the endpoint id of B gets 404 and B keeps its endpoint', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/v1/endpoints/${endpointB.id}`,
      headers: bearer(partnerA.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(svix.endpointCount(partnerB.id)).toBe(1);

    const own = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${endpointB.id}`,
      headers: bearer(partnerB.token),
    });
    expect(own.statusCode).toBe(200);
    expect((own.json() as EndpointView).url).toBe('https://hooks.beta.example/in');
  });

  it('req-403-partner-auth: AC-2 partner A changing the auth of the endpoint id of B gets 404 and B headers stay unchanged', async () => {
    const before = svix.headersOf(partnerB.id, endpointB.id);

    const res = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${endpointB.id}/auth`,
      headers: bearer(partnerA.token),
      payload: { type: 'none' },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(before).toEqual({ Authorization: 'Bearer bt-b' });
    expect(svix.headersOf(partnerB.id, endpointB.id)).toEqual(before);
    expect(svix.endpointMetadataOf(partnerB.id, endpointB.id)).toEqual({
      authType: 'bearer',
    });
  });

  it('req-403-partner-auth: AC-2 partner A reading the secret of the endpoint id of B gets 404', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${endpointB.id}/secret`,
      headers: bearer(partnerA.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-403-partner-auth: AC-2 partner A listing endpoints sees only its own endpoint', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partnerA.token),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: EndpointView[] };
    expect(body.data.map((item) => item.id)).toEqual([endpointA.id]);
  });
});

describe('req-403-partner-auth: AC-3 no token in the logs', () => {
  it('req-403-partner-auth: AC-3 three partner calls leave no log line with the token or its secret part', async () => {
    const logs = collectingStream();
    const logged = buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      logStream: logs.stream,
    });
    try {
      const res = await logged.inject({
        method: 'POST',
        url: '/v1/partners',
        headers: operatorHeaders,
        payload: { name: 'Acme' },
      });
      const partner = res.json() as CreatedPartner;

      await logged.inject({
        method: 'GET',
        url: '/v1/endpoints',
        headers: bearer(partner.token),
      });
      await logged.inject({
        method: 'GET',
        url: '/v1/event-types',
        headers: bearer(partner.token),
      });
      await logged.inject({
        method: 'GET',
        url: '/v1/endpoints/ep_1',
        headers: bearer(partner.token),
      });

      const text = logs.text();
      expect(text).toContain('/v1/endpoints');
      expect(text).not.toContain(partner.token);
      expect(text).not.toContain(secretOf(partner.token));
      expect(text).not.toContain(OPERATOR_TOKEN);
    } finally {
      await logged.close();
    }
  });

  it('req-403-partner-auth: AC-3 a wrong token sent in a request is not logged either', async () => {
    const logs = collectingStream();
    const logged = buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: false,
      logStream: logs.stream,
    });
    const wrong = `pp.app_1.${UNKNOWN_SECRET}`;
    try {
      await logged.inject({
        method: 'GET',
        url: '/v1/endpoints',
        headers: bearer(wrong),
      });

      expect(logs.text()).not.toContain(UNKNOWN_SECRET);
      expect(logs.text()).not.toContain(wrong);
    } finally {
      await logged.close();
    }
  });
});

describe('req-403-partner-auth: scheme case and upstream logs', () => {
  it('req-403-partner-auth: accepts the Bearer scheme in any case', async () => {
    const created = await app.inject({ method: 'POST', url: '/v1/partners', headers: operatorHeaders, payload: { name: 'Case Co' } });
    const { token } = created.json() as CreatedPartner;
    for (const scheme of ['bearer', 'BEARER', 'Bearer ']) {
      const res = await app.inject({ method: 'GET', url: '/v1/endpoints', headers: { authorization: `${scheme} ${token}` } });
      expect(res.statusCode, scheme).toBe(200);
    }
  });

  it('req-403-partner-auth: a Svix fault logs the operation and no Svix text or token', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logged = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: stream });
    const created = await logged.inject({ method: 'POST', url: '/v1/partners', headers: operatorHeaders, payload: { name: 'Log Co' } });
    const { token } = created.json() as CreatedPartner;
    svix.setOutage(true);
    const res = await logged.inject({ method: 'GET', url: '/v1/partners', headers: operatorHeaders });
    expect(res.statusCode).toBe(502);
    await logged.close();
    const faults = lines.filter((line) => line.includes('webhook service call failed'));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toContain('"operation":"listApplications"');
    const all = lines.join('\n');
    expect(all).not.toContain('SVIX_FAULT_SENTINEL');
    expect(all).not.toContain(secretOf(token));
  });
});
