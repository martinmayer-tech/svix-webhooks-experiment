import { EVENT_TYPES } from '@svix-webhooks-experiment/api-events';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const UPSTREAM_MESSAGE = 'The webhook service failed.';
const PARTNER_URL = 'https://hooks.partner-a.example/in';
// Fragments that must never appear in a reply for the AUTH_CASES secrets below.
const SECRET_FRAGMENTS = ['dTE6cDE=', 'Bearer', 'Basic ', '"t1"', '"k1"', '"p1"'];

interface CreatedPartner {
  id: string;
  name: string;
  createdAt: string;
  token: string;
}

interface AuthView {
  type: string;
  headerName?: string;
  username?: string;
}

interface EndpointView {
  id: string;
  url: string;
  description: string;
  eventTypes: string[];
  auth: AuthView;
  createdAt: string;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: { field: string; message: string }[];
  };
}

const operatorHeaders = { authorization: `Bearer ${OPERATOR_TOKEN}` };

function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

let svix: FakeSvix;
let app: FastifyInstance;
let partner: CreatedPartner;

beforeEach(async () => {
  svix = createFakeSvix();
  app = buildApp({
    svix,
    operatorToken: OPERATOR_TOKEN,
    allowHttp: false,
    logStream: quietLogStream(),
  });
  const res = await app.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: operatorHeaders,
    payload: { name: 'Acme' },
  });
  partner = res.json() as CreatedPartner;
});

afterEach(async () => {
  await app.close();
});

function register(payload: Record<string, unknown>, token: string = partner.token) {
  return app.inject({
    method: 'POST',
    url: '/v1/endpoints',
    headers: bearer(token),
    payload,
  });
}

async function registerOk(payload: Record<string, unknown>): Promise<EndpointView> {
  const res = await register(payload);
  expect(res.statusCode).toBe(201);
  return res.json() as EndpointView;
}

function expectNoSecretIn(text: string): void {
  for (const fragment of SECRET_FRAGMENTS) {
    expect(text).not.toContain(fragment);
  }
}

function expectViewShape(view: EndpointView): void {
  expect(Object.keys(view).sort()).toEqual(['auth', 'createdAt', 'description', 'disabled', 'eventTypes', 'id', 'url']);
  expect(new Date(view.createdAt).toISOString()).toBe(view.createdAt);
}

const AUTH_CASES = [
  {
    label: 'none',
    auth: { type: 'none' },
    headers: {},
    view: { type: 'none' },
    metadata: { authType: 'none' },
  },
  {
    label: 'bearer',
    auth: { type: 'bearer', token: 't1' },
    headers: { Authorization: 'Bearer t1' },
    view: { type: 'bearer' },
    metadata: { authType: 'bearer' },
  },
  {
    label: 'apiKey',
    auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k1' },
    headers: { 'X-Partner-Key': 'k1' },
    view: { type: 'apiKey', headerName: 'X-Partner-Key' },
    metadata: { authType: 'apiKey', headerName: 'X-Partner-Key' },
  },
  {
    label: 'basic',
    auth: { type: 'basic', username: 'u1', password: 'p1' },
    headers: { Authorization: 'Basic dTE6cDE=' },
    view: { type: 'basic', username: 'u1' },
    metadata: { authType: 'basic', username: 'u1' },
  },
];

describe('req-404-endpoint-registration: AC-1 each auth option maps to its header', () => {
  for (const testCase of AUTH_CASES) {
    it(`req-404-endpoint-registration: AC-1 ${testCase.label} auth sets the header the fake receives and the reply shows the view`, async () => {
      const res = await register({
        url: PARTNER_URL,
        description: 'Orders',
        eventTypes: ['order.created'],
        auth: testCase.auth,
      });

      expect(res.statusCode).toBe(201);
      const body = res.json() as EndpointView;
      expectViewShape(body);
      expect(body.auth).toEqual(testCase.view);
      expect(svix.headersOf(partner.id, body.id)).toEqual(testCase.headers);
      expect(svix.endpointMetadataOf(partner.id, body.id)).toEqual(testCase.metadata);
      expectNoSecretIn(res.body);
      const metadataText = JSON.stringify(svix.endpointMetadataOf(partner.id, body.id));
      expect(metadataText).not.toContain('t1');
      expect(metadataText).not.toContain('k1');
      expect(metadataText).not.toContain('p1');
    });
  }

  it('req-404-endpoint-registration: AC-1 apiKey without a headerName uses X-API-Key', async () => {
    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'apiKey', key: 'k1' },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json() as EndpointView;
    expect(body.auth).toEqual({ type: 'apiKey', headerName: 'X-API-Key' });
    expect(svix.headersOf(partner.id, body.id)).toEqual({ 'X-API-Key': 'k1' });
  });
});

describe('req-404-endpoint-registration: AC-2 bad input names the field', () => {
  const BAD_CASES: {
    label: string;
    payload: Record<string, unknown>;
    field: string;
  }[] = [
    {
      label: 'an ftp URL',
      payload: { url: 'ftp://hooks.example.com/in', auth: { type: 'none' } },
      field: 'url',
    },
    {
      label: 'an http URL while PORTAL_ALLOW_HTTP is false',
      payload: { url: 'http://hooks.example.com/in', auth: { type: 'none' } },
      field: 'url',
    },
    {
      label: 'the event type foo.bar',
      payload: {
        url: PARTNER_URL,
        eventTypes: ['foo.bar'],
        auth: { type: 'none' },
      },
      field: 'eventTypes',
    },
    {
      label: 'the header name Svix-Id',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'apiKey', headerName: 'Svix-Id', key: 'k1' },
      },
      field: 'headerName',
    },
    {
      label: 'a username with a colon',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'basic', username: 'a:b', password: 'p1' },
      },
      field: 'username',
    },
  ];

  for (const testCase of BAD_CASES) {
    it(`req-404-endpoint-registration: AC-2 ${testCase.label} gets 400 and details name the field ${testCase.field}`, async () => {
      const res = await register(testCase.payload);

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details?.some((detail) => detail.field.includes(testCase.field))).toBe(true);
      expect(svix.endpointCount(partner.id)).toBe(0);
    });
  }
});

describe('req-404-endpoint-registration: input rules', () => {
  it('req-404-endpoint-registration: a URL of 2048 characters is accepted', async () => {
    const url = `https://h.example/${'a'.repeat(2048 - 'https://h.example/'.length)}`;
    expect(url).toHaveLength(2048);

    const res = await register({ url, auth: { type: 'none' } });

    expect(res.statusCode).toBe(201);
  });

  it('req-404-endpoint-registration: a URL of 2049 characters gets 400 naming url', async () => {
    const url = `https://h.example/${'a'.repeat(2049 - 'https://h.example/'.length)}`;

    const res = await register({ url, auth: { type: 'none' } });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('url'))).toBe(true);
  });

  it('req-404-endpoint-registration: an http URL is accepted when PORTAL_ALLOW_HTTP is true', async () => {
    const httpApp = buildApp({
      svix,
      operatorToken: OPERATOR_TOKEN,
      allowHttp: true,
      logStream: quietLogStream(),
    });
    try {
      const res = await httpApp.inject({
        method: 'POST',
        url: '/v1/endpoints',
        headers: bearer(partner.token),
        payload: { url: 'http://hooks.example.com/in', auth: { type: 'none' } },
      });

      expect(res.statusCode).toBe(201);
      expect((res.json() as EndpointView).url).toBe('http://hooks.example.com/in');
    } finally {
      await httpApp.close();
    }
  });

  it('req-404-endpoint-registration: a URL that does not parse gets 400 naming url', async () => {
    const res = await register({ url: 'not a url', auth: { type: 'none' } });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('url'))).toBe(true);
  });

  it('req-404-endpoint-registration: a URL with a user name or password gets 400 naming url and creates nothing', async () => {
    for (const url of ['https://u1:p1@hooks.example.com/in', 'https://u1@hooks.example.com/in']) {
      const res = await register({ url, auth: { type: 'none' } });

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.details?.some((detail) => detail.field === 'url')).toBe(true);
      expect(res.body).not.toContain('p1');
    }
    expect(await svix.listEndpoints(partner.id)).toEqual([]);
  });

  it('req-404-endpoint-registration: a missing url gets 400 naming url', async () => {
    const res = await register({ auth: { type: 'none' } });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('url'))).toBe(true);
  });

  it('req-404-endpoint-registration: a description of 200 characters is accepted and 201 is rejected', async () => {
    const ok = await register({
      url: PARTNER_URL,
      description: 'd'.repeat(200),
      auth: { type: 'none' },
    });
    const tooLong = await register({
      url: PARTNER_URL,
      description: 'd'.repeat(201),
      auth: { type: 'none' },
    });

    expect(ok.statusCode).toBe(201);
    expect(tooLong.statusCode).toBe(400);
    const body = tooLong.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('description'))).toBe(true);
  });

  it('req-404-endpoint-registration: omitted eventTypes is stored as an empty list', async () => {
    const view = await registerOk({ url: PARTNER_URL, auth: { type: 'none' } });

    expect(view.eventTypes).toEqual([]);
    expect(svix.endpointCount(partner.id)).toBe(1);
    const stored = await svix.listEndpoints(partner.id);
    expect(stored[0]?.eventTypes).toEqual([]);
  });

  it('req-404-endpoint-registration: all 11 unique event types are accepted in order', async () => {
    const view = await registerOk({
      url: PARTNER_URL,
      eventTypes: [...EVENT_TYPES],
      auth: { type: 'none' },
    });

    expect(view.eventTypes).toEqual([...EVENT_TYPES]);
  });

  it('req-404-endpoint-registration: duplicate event types get 400 naming eventTypes', async () => {
    const res = await register({
      url: PARTNER_URL,
      eventTypes: ['order.created', 'order.created'],
      auth: { type: 'none' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.startsWith('eventTypes'))).toBe(true);
  });

  it('req-404-endpoint-registration: an explicit empty eventTypes list gets 400 naming eventTypes', async () => {
    const res = await register({
      url: PARTNER_URL,
      eventTypes: [],
      auth: { type: 'none' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.startsWith('eventTypes'))).toBe(true);
  });

  it('req-404-endpoint-registration: an extra top-level property gets 400 naming that property', async () => {
    const res = await register({
      url: PARTNER_URL,
      colour: 'red',
      auth: { type: 'none' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('colour'))).toBe(true);
  });

  it('req-404-endpoint-registration: several bad fields are all reported in one reply', async () => {
    const res = await register({
      url: 'ftp://hooks.example.com/in',
      eventTypes: ['foo.bar'],
      auth: { type: 'none' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    const fields = (body.error.details ?? []).map((detail) => detail.field);
    expect(fields.some((field) => field.includes('url'))).toBe(true);
    expect(fields.some((field) => field.startsWith('eventTypes'))).toBe(true);
  });

  it('req-404-endpoint-registration: an unknown auth type gets 400 naming auth', async () => {
    const res = await register({ url: PARTNER_URL, auth: { type: 'oauth' } });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('auth'))).toBe(true);
  });

  it('req-404-endpoint-registration: a missing auth gets 400 naming auth', async () => {
    const res = await register({ url: PARTNER_URL });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('auth'))).toBe(true);
  });

  it('req-404-endpoint-registration: malformed JSON gets 400 VALIDATION_ERROR', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/endpoints',
      headers: { ...bearer(partner.token), 'content-type': 'application/json' },
      payload: '{"url": ',
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  const RESERVED_HEADERS = [
    'Authorization',
    'authorization',
    'Content-Type',
    'content-length',
    'Host',
    'User-Agent',
    'svix-id',
    'X-Svix-Signature',
    'webhook-id',
    'Transfer-Encoding',
    'Proxy-Authorization',
    'Keep-Alive',
    'TE',
    'Upgrade',
    'Connection',
    'Trailer',
    'X-Amz-Date',
  ];

  for (const headerName of RESERVED_HEADERS) {
    it(`req-404-endpoint-registration: the reserved header name ${headerName} gets 400 naming headerName`, async () => {
      const res = await register({
        url: PARTNER_URL,
        auth: { type: 'apiKey', headerName, key: 'k1' },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.details?.some((detail) => detail.field.includes('headerName'))).toBe(true);
      expect(svix.endpointCount(partner.id)).toBe(0);
    });
  }

  const BAD_SECRET_CASES: {
    label: string;
    payload: Record<string, unknown>;
    field: string;
  }[] = [
    {
      label: 'a header name of 65 characters',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'apiKey', headerName: `A${'b'.repeat(64)}`, key: 'k1' },
      },
      field: 'headerName',
    },
    {
      label: 'a header name that starts with a digit',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'apiKey', headerName: '1Header', key: 'k1' },
      },
      field: 'headerName',
    },
    {
      label: 'an API key with a space',
      payload: { url: PARTNER_URL, auth: { type: 'apiKey', key: 'k 1' } },
      field: 'key',
    },
    {
      label: 'an API key of 513 characters',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'apiKey', key: 'k'.repeat(513) },
      },
      field: 'key',
    },
    {
      label: 'an empty bearer token',
      payload: { url: PARTNER_URL, auth: { type: 'bearer', token: '' } },
      field: 'token',
    },
    {
      label: 'a basic password with a space',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'basic', username: 'u1', password: 'p 1' },
      },
      field: 'password',
    },
    {
      label: 'a username of 129 characters',
      payload: {
        url: PARTNER_URL,
        auth: { type: 'basic', username: 'u'.repeat(129), password: 'p1' },
      },
      field: 'username',
    },
  ];

  for (const testCase of BAD_SECRET_CASES) {
    it(`req-404-endpoint-registration: ${testCase.label} gets 400 naming ${testCase.field}`, async () => {
      const res = await register(testCase.payload);

      expect(res.statusCode).toBe(400);
      const body = res.json() as ErrorBody;
      expect(body.error.details?.some((detail) => detail.field.includes(testCase.field))).toBe(true);
      expect(res.body).not.toMatch(/k 1|p 1/);
      expect(svix.endpointCount(partner.id)).toBe(0);
    });
  }

  it('req-404-endpoint-registration: an API key of 512 characters is accepted', async () => {
    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'apiKey', key: 'k'.repeat(512) },
    });

    expect(res.statusCode).toBe(201);
  });

  it('req-404-endpoint-registration: the header name X-Partner-Key is accepted', async () => {
    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k1' },
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('req-404-endpoint-registration: AC-3 care and the empty list', () => {
  it('req-404-endpoint-registration: AC-3 a partner with no endpoint gets 200 with data []', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: [] });
  });

  it('req-404-endpoint-registration: AC-3 create, read, switch to none, read the secret, then delete', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    const read = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${created.id}`,
      headers: bearer(partner.token),
    });
    expect(read.statusCode).toBe(200);
    expect((read.json() as EndpointView).id).toBe(created.id);

    const switched = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${created.id}/auth`,
      headers: bearer(partner.token),
      payload: { type: 'none' },
    });
    expect(switched.statusCode).toBe(200);
    const switchedBody = switched.json() as EndpointView;
    expectViewShape(switchedBody);
    expect(switchedBody.auth).toEqual({ type: 'none' });
    expect(svix.headersOf(partner.id, created.id)).toEqual({});

    const secret = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${created.id}/secret`,
      headers: bearer(partner.token),
    });
    expect(secret.statusCode).toBe(200);
    expect((secret.json() as { key: string }).key).toMatch(/^whsec_/);

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/v1/endpoints/${created.id}`,
      headers: bearer(partner.token),
    });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');

    const gone = await app.inject({
      method: 'GET',
      url: `/v1/endpoints/${created.id}`,
      headers: bearer(partner.token),
    });
    expect(gone.statusCode).toBe(404);
    expect(gone.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-404-endpoint-registration: AC-3 the list holds the partner endpoints in creation order', async () => {
    const first = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'none' },
    });
    const second = await registerOk({
      url: 'https://hooks.partner-a.example/two',
      auth: { type: 'none' },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: EndpointView[] };
    expect(body.data.map((item) => item.id)).toEqual([first.id, second.id]);
  });

  it('req-404-endpoint-registration: GET /v1/endpoints/{id} with an unknown id gets 404 NOT_FOUND', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints/ep_999',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-404-endpoint-registration: GET /v1/endpoints/{id} with a malformed id gets 400 VALIDATION_ERROR', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints/not-an-id',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('req-404-endpoint-registration: GET /v1/endpoints/{id}/secret with an unknown id gets 404', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints/ep_999/secret',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-404-endpoint-registration: DELETE with an unknown id gets 404 NOT_FOUND', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/v1/endpoints/ep_999',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('req-404-endpoint-registration: PUT /v1/endpoints/{id}/auth replaces the headers and metadata', () => {
  it('req-404-endpoint-registration: a switch from bearer to basic replaces the header and the metadata', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${created.id}/auth`,
      headers: bearer(partner.token),
      payload: { type: 'basic', username: 'u1', password: 'p1' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as EndpointView;
    expectViewShape(body);
    expect(body.auth).toEqual({ type: 'basic', username: 'u1' });
    expect(svix.headersOf(partner.id, created.id)).toEqual({
      Authorization: 'Basic dTE6cDE=',
    });
    expect(svix.endpointMetadataOf(partner.id, created.id)).toEqual({
      authType: 'basic',
      username: 'u1',
    });
    expectNoSecretIn(res.body);
  });

  it('req-404-endpoint-registration: a switch from basic to apiKey drops the username from the metadata', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'basic', username: 'u1', password: 'p1' },
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${created.id}/auth`,
      headers: bearer(partner.token),
      payload: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k1' },
    });

    expect(res.statusCode).toBe(200);
    expect(svix.headersOf(partner.id, created.id)).toEqual({
      'X-Partner-Key': 'k1',
    });
    expect(svix.endpointMetadataOf(partner.id, created.id)).toEqual({
      authType: 'apiKey',
      headerName: 'X-Partner-Key',
    });
  });

  it('req-404-endpoint-registration: a switch to none with no endpoint gets 404 NOT_FOUND', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/v1/endpoints/ep_999/auth',
      headers: bearer(partner.token),
      payload: { type: 'none' },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-404-endpoint-registration: a bad auth body on PUT gets 400 and the headers stay unchanged', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${created.id}/auth`,
      headers: bearer(partner.token),
      payload: { type: 'apiKey', headerName: 'Svix-Id', key: 'k1' },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.details?.some((detail) => detail.field.includes('headerName'))).toBe(true);
    expect(svix.headersOf(partner.id, created.id)).toEqual({
      Authorization: 'Bearer t1',
    });
  });

  it('req-404-endpoint-registration: PUT with a malformed endpoint id gets 400', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/v1/endpoints/nope/auth',
      headers: bearer(partner.token),
      payload: { type: 'none' },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('req-404-endpoint-registration: an endpoint never runs without its auth headers', () => {
  function onlyEndpointId(): string {
    const id = svix.endpointIds(partner.id)[0];
    expect(id).toBeDefined();
    return id as string;
  }

  it('req-404-endpoint-registration: a header write failure with a failed rollback leaves the endpoint disabled and returns 502', async () => {
    svix.failNextHeaderWrite();
    svix.failNextDelete();

    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE },
    });
    expect(svix.endpointCount(partner.id)).toBe(1);
    expect(svix.isDisabled(partner.id, onlyEndpointId())).toBe(true);
  });

  it('req-404-endpoint-registration: a bearer endpoint is enabled after a successful create', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    expect(svix.isDisabled(partner.id, created.id)).toBe(false);
    expect(svix.headersOf(partner.id, created.id)).toEqual({
      Authorization: 'Bearer t1',
    });
  });

  it('req-404-endpoint-registration: an endpoint with auth none is created enabled', async () => {
    const created = await registerOk({
      url: PARTNER_URL,
      auth: { type: 'none' },
    });

    expect(svix.isDisabled(partner.id, created.id)).toBe(false);
  });

  it('req-404-endpoint-registration: an enable failure deletes the endpoint and returns 502', async () => {
    svix.failNextEnable();

    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE },
    });
    expect(svix.endpointCount(partner.id)).toBe(0);
  });
});

describe('req-404-endpoint-registration: a Svix fault gets 502', () => {
  it('req-404-endpoint-registration: a header write failure deletes the endpoint and returns 502 with the fixed message', async () => {
    svix.failNextHeaderWrite();

    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE },
    });
    expect(res.body).not.toContain(SVIX_FAULT_SENTINEL);
    expect(res.body).not.toContain('t1');
    expect(svix.endpointCount(partner.id)).toBe(0);

    const list = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partner.token),
    });
    expect(list.json()).toEqual({ data: [] });
  });

  it('req-404-endpoint-registration: a header write failure with auth none does not write headers, so the create still gets 201', async () => {
    svix.failNextHeaderWrite();

    const res = await register({ url: PARTNER_URL, auth: { type: 'none' } });

    expect(res.statusCode).toBe(201);
    expect(svix.endpointCount(partner.id)).toBe(1);
  });

  it('req-404-endpoint-registration: a Svix outage on the list gets 502 with no fault text and no token', async () => {
    svix.setOutage(true);

    const res = await app.inject({
      method: 'GET',
      url: '/v1/endpoints',
      headers: bearer(partner.token),
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE },
    });
    expect(res.body).not.toContain(SVIX_FAULT_SENTINEL);
    expect(res.body).not.toContain(partner.token);
  });

  it('req-404-endpoint-registration: a Svix outage on create gets 502 with no fault text and no secret', async () => {
    svix.setOutage(true);

    const res = await register({
      url: PARTNER_URL,
      auth: { type: 'bearer', token: 't1' },
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE },
    });
    expect(res.body).not.toContain(SVIX_FAULT_SENTINEL);
    expect(res.body).not.toContain('t1');
  });
});
