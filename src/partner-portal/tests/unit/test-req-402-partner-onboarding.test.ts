import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const TOKEN_PATTERN = /^pp\.app_[A-Za-z0-9]{1,64}\.[A-Za-z0-9_-]{43}$/;

interface CreatedPartner {
  id: string;
  name: string;
  createdAt: string;
  token: string;
}

interface PartnerListing {
  data: { id: string; name: string; createdAt: string }[];
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

// The part of a partner token after the second dot.
function secretOf(token: string): string {
  return token.split('.').slice(2).join('.');
}

const operatorHeaders = { authorization: `Bearer ${OPERATOR_TOKEN}` };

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

async function listEndpointsWith(token: string) {
  return app.inject({
    method: 'GET',
    url: '/v1/endpoints',
    headers: { authorization: `Bearer ${token}` },
  });
}

describe('req-402-partner-onboarding: AC-1 create returns the token once', () => {
  it('req-402-partner-onboarding: AC-1 create with the operator token returns 201 with id, name, createdAt, and a pp token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: operatorHeaders,
      payload: { name: 'Acme' },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json() as CreatedPartner;
    expect(Object.keys(body).sort()).toEqual(['createdAt', 'id', 'name', 'token']);
    expect(body.id).toMatch(/^app_[A-Za-z0-9]{1,64}$/);
    expect(body.name).toBe('Acme');
    expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
    expect(body.token).toMatch(TOKEN_PATTERN);
    expect(body.token.startsWith(`pp.${body.id}.`)).toBe(true);
  });

  it('req-402-partner-onboarding: AC-1 the token secret part is 43 base64url characters', async () => {
    const partner = await createPartner();

    expect(secretOf(partner.token)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('req-402-partner-onboarding: AC-1 the Svix application holds kind partner and the SHA-256 of the token', async () => {
    const partner = await createPartner();

    expect(svix.applicationMetadataOf(partner.id)).toEqual({
      kind: 'partner',
      tokenSha256: sha256Hex(partner.token),
    });
  });

  it('req-402-partner-onboarding: AC-1 the Svix application holds no token and no token secret part', async () => {
    const partner = await createPartner();
    const metadata = svix.applicationMetadataOf(partner.id) ?? {};

    expect(Object.values(metadata)).not.toContain(partner.token);
    expect(JSON.stringify(metadata)).not.toContain(secretOf(partner.token));
  });

  it('req-402-partner-onboarding: AC-1 the Svix application is named after the partner', async () => {
    const partner = await createPartner('Acme');

    expect(svix.applicationMetadataOf(partner.id)).toBeDefined();
    const apps = await svix.listApplications();
    expect(apps.find((application) => application.id === partner.id)?.name).toBe('Acme');
  });

  it('req-402-partner-onboarding: AC-1 two creates give two different tokens', async () => {
    const first = await createPartner('Acme');
    const second = await createPartner('Beta');

    expect(first.token).not.toBe(second.token);
  });
});

describe('req-402-partner-onboarding: name bounds and body checks', () => {
  it('req-402-partner-onboarding: a name of 100 characters is accepted', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: operatorHeaders,
      payload: { name: 'n'.repeat(100) },
    });

    expect(res.statusCode).toBe(201);
  });

  const BAD_NAME_CASES: { label: string; payload: Record<string, unknown> }[] = [
    { label: 'a name of 101 characters', payload: { name: 'n'.repeat(101) } },
    { label: 'an empty name', payload: { name: '' } },
    { label: 'a missing name', payload: {} },
    { label: 'a name that is a number', payload: { name: 42 } },
    { label: 'an extra property', payload: { name: 'Acme', role: 'admin' } },
  ];

  for (const testCase of BAD_NAME_CASES) {
    it(`req-402-partner-onboarding: ${testCase.label} gets 400 VALIDATION_ERROR and creates no application`, async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/v1/partners',
        headers: operatorHeaders,
        payload: testCase.payload,
      });

      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
      expect(await svix.listApplications()).toHaveLength(0);
    });
  }

  it('req-402-partner-onboarding: malformed JSON gets 400 VALIDATION_ERROR', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: { ...operatorHeaders, 'content-type': 'application/json' },
      payload: '{"name": ',
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('req-402-partner-onboarding: create with no token gets 401 UNAUTHORIZED', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      payload: { name: 'Acme' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(await svix.listApplications()).toHaveLength(0);
  });

  it('req-402-partner-onboarding: create with a wrong operator token gets 401 UNAUTHORIZED', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: {
        authorization: 'Bearer wrong-operator-token-0123456789abcdef',
      },
      payload: { name: 'Acme' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('req-402-partner-onboarding: AC-2 list hides tokens, and an empty list is empty', () => {
  it('req-402-partner-onboarding: AC-2 with no partner application the list is 200 with data []', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/partners',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: [] });
  });

  it('req-402-partner-onboarding: AC-2 after two creates the list holds two items with id, name, and createdAt only', async () => {
    await createPartner('Acme');
    await createPartner('Beta');

    const res = await app.inject({
      method: 'GET',
      url: '/v1/partners',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as PartnerListing;
    expect(body.data).toHaveLength(2);
    expect(body.data.map((item) => item.name).sort()).toEqual(['Acme', 'Beta']);
    for (const item of body.data) {
      expect(Object.keys(item).sort()).toEqual(['createdAt', 'id', 'name']);
    }
  });

  it('req-402-partner-onboarding: AC-2 the list holds no token and no tokenSha256', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'GET',
      url: '/v1/partners',
      headers: operatorHeaders,
    });

    expect(res.body).not.toContain(partner.token);
    expect(res.body).not.toContain(secretOf(partner.token));
    expect(res.body).not.toContain('tokenSha256');
    expect(res.body).not.toContain('"token"');
  });

  it('req-402-partner-onboarding: AC-2 the list skips applications that are not partners', async () => {
    await createPartner('Acme');
    await svix.createApplication('internal', { kind: 'other' });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/partners',
      headers: operatorHeaders,
    });

    const body = res.json() as PartnerListing;
    expect(body.data.map((item) => item.name)).toEqual(['Acme']);
  });
});

describe('req-402-partner-onboarding: AC-3 reissue', () => {
  it('req-402-partner-onboarding: AC-3 reissue returns 200 with a new token that differs from the first', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'POST',
      url: `/v1/partners/${partner.id}/token`,
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as CreatedPartner;
    expect(body.id).toBe(partner.id);
    expect(body.name).toBe('Acme');
    expect(body.token).toMatch(TOKEN_PATTERN);
    expect(body.token).not.toBe(partner.token);
  });

  it('req-402-partner-onboarding: AC-3 reissue writes the hash of the new token and keeps kind partner', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'POST',
      url: `/v1/partners/${partner.id}/token`,
      headers: operatorHeaders,
    });
    const body = res.json() as CreatedPartner;

    expect(svix.applicationMetadataOf(partner.id)).toEqual({
      kind: 'partner',
      tokenSha256: sha256Hex(body.token),
    });
  });

  it('req-402-partner-onboarding: AC-3 the new token works and the first token gets 401', async () => {
    const partner = await createPartner('Acme');
    const reissued = await app.inject({
      method: 'POST',
      url: `/v1/partners/${partner.id}/token`,
      headers: operatorHeaders,
    });
    const newToken = (reissued.json() as CreatedPartner).token;

    const withNew = await listEndpointsWith(newToken);
    const withOld = await listEndpointsWith(partner.token);

    expect(withNew.statusCode).toBe(200);
    expect(withNew.json()).toEqual({ data: [] });
    expect(withOld.statusCode).toBe(401);
    expect(withOld.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-402-partner-onboarding: AC-3 reissue for an unknown partner id gets 404 NOT_FOUND', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners/app_999999/token',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('req-402-partner-onboarding: AC-3 reissue for an application that is not a partner gets 404 NOT_FOUND', async () => {
    const internal = await svix.createApplication('internal', {
      kind: 'other',
    });

    const res = await app.inject({
      method: 'POST',
      url: `/v1/partners/${internal.id}/token`,
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(svix.applicationMetadataOf(internal.id)).toEqual({ kind: 'other' });
  });

  it('req-402-partner-onboarding: AC-3 reissue with a malformed partner id gets 400 VALIDATION_ERROR', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners/partner-1/token',
      headers: operatorHeaders,
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('req-402-partner-onboarding: AC-3 reissue with no token gets 401 UNAUTHORIZED', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'POST',
      url: `/v1/partners/${partner.id}/token`,
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});

describe('req-402-partner-onboarding: a partner token gets 401 on operator routes', () => {
  it('req-402-partner-onboarding: a partner token on POST /v1/partners gets 401 and creates nothing', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: { authorization: `Bearer ${partner.token}` },
      payload: { name: 'Evil' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(await svix.listApplications()).toHaveLength(1);
  });

  it('req-402-partner-onboarding: a partner token on GET /v1/partners gets 401', async () => {
    const partner = await createPartner('Acme');

    const res = await app.inject({
      method: 'GET',
      url: '/v1/partners',
      headers: { authorization: `Bearer ${partner.token}` },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('req-402-partner-onboarding: a partner token on POST /v1/partners/{id}/token gets 401 and the hash is unchanged', async () => {
    const partner = await createPartner('Acme');
    const before = svix.applicationMetadataOf(partner.id);

    const res = await app.inject({
      method: 'POST',
      url: `/v1/partners/${partner.id}/token`,
      headers: { authorization: `Bearer ${partner.token}` },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
    expect(svix.applicationMetadataOf(partner.id)).toEqual(before);
  });
});

describe('req-402-partner-onboarding: a Svix fault on create gets 502', () => {
  it('req-402-partner-onboarding: create during a Svix outage gets 502 UPSTREAM_ERROR with no fault text', async () => {
    svix.setOutage(true);

    const res = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      headers: operatorHeaders,
      payload: { name: 'Acme' },
    });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({
      error: { code: 'UPSTREAM_ERROR', message: 'The webhook service failed.' },
    });
    expect(res.body).not.toContain(SVIX_FAULT_SENTINEL);
    expect(res.body).not.toContain(OPERATOR_TOKEN);
  });
});
