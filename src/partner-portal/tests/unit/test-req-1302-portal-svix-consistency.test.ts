import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildApp } from '../../src/app.js';
import type { PortalSvix } from '../../src/svix-port.js';
import { createFakeSvix, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const UPSTREAM_MESSAGE = 'The webhook service failed.';
const PARTNER_URL = 'https://hooks.partner-a.example/in';
const UNDO_LINE = 'webhook service undo failed';
// The 11 names Svix v1.105.0 refused in the round 3 probe that the portal accepted.
const SVIX_REFUSED_NAMES = [
  'Age',
  'Cache-Control',
  'Content-Encoding',
  'Content-Language',
  'Content-Location',
  'Expires',
  'Pragma',
  'Proxy-Authenticate',
  'Warning',
  'X-Amzn-Trace-Id',
  'X-Amzn-Foo',
];
// Hop-by-hop and request-control names a proxy may drop or act on (S-006).
const PROXY_CONTROL_NAMES = ['Proxy-Connection', 'Http2-Settings', 'Max-Forwards', 'Expect'];

interface LogLine {
  msg?: string;
  operation?: string;
  svixStatus?: number;
  [key: string]: unknown;
}

interface ErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

let svix: FakeSvix;
let app: FastifyInstance;
let lines: LogLine[];
let rawLog: string;
let partnerId: string;
let partnerToken: string;

function lineStream(): Writable {
  return new Writable({
    write(chunk, _encoding, done) {
      const text = String(chunk);
      rawLog += text;
      for (const line of text.split('\n')) {
        if (line.trim() !== '') lines.push(JSON.parse(line) as LogLine);
      }
      done();
    },
  });
}

function portal(port: PortalSvix): FastifyInstance {
  return buildApp({ svix: port, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: lineStream() });
}

/** Wraps the fake so the listed calls of one operation fail, counted from 1. */
function failingCalls(target: FakeSvix, operation: keyof PortalSvix, failAt: number[]): PortalSvix {
  let count = 0;
  return new Proxy(target, {
    get(object, key, receiver) {
      const value = Reflect.get(object, key, receiver) as unknown;
      if (key !== operation || typeof value !== 'function') return value;
      return (...args: unknown[]) => {
        count += 1;
        if (failAt.includes(count)) {
          return Promise.reject(Object.assign(new Error(`${SVIX_FAULT_SENTINEL}: refused`), { code: 500 }));
        }
        return (value as (...a: unknown[]) => Promise<unknown>).apply(object, args);
      };
    },
  });
}

async function onboard(target: FastifyInstance, name = 'Acme') {
  return target.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    payload: { name },
  });
}

async function useApp(port: PortalSvix): Promise<void> {
  app = portal(port);
  const res = await onboard(app);
  const body = res.json() as { id: string; token: string };
  partnerId = body.id;
  partnerToken = body.token;
}

function partnerCall(method: 'POST' | 'PUT' | 'GET', url: string, payload?: Record<string, unknown>) {
  return app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${partnerToken}` },
    ...(payload === undefined ? {} : { payload }),
  });
}

function expectUpstream(res: { statusCode: number; body: string }): void {
  expect(res.statusCode).toBe(502);
  expect((JSON.parse(res.body) as ErrorBody).error).toEqual({ code: 'UPSTREAM_ERROR', message: UPSTREAM_MESSAGE });
  expect(res.body).not.toContain(SVIX_FAULT_SENTINEL);
}

beforeEach(() => {
  svix = createFakeSvix();
  lines = [];
  rawLog = '';
});

afterEach(async () => {
  await app.close();
});

describe('req-1302-portal-svix-consistency: header names that Svix refuses get 400 (AC-1)', () => {
  beforeEach(async () => {
    await useApp(svix);
  });

  it.each([...SVIX_REFUSED_NAMES, ...PROXY_CONTROL_NAMES])('refuses %s on POST /v1/endpoints with no Svix call', async (headerName) => {
    const res = await partnerCall('POST', '/v1/endpoints', {
      url: PARTNER_URL,
      auth: { type: 'apiKey', headerName, key: 'k1' },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details?.map((detail) => detail.field)).toEqual(['auth.headerName']);
    expect(svix.endpointCount(partnerId)).toBe(0);
  });

  it.each([...SVIX_REFUSED_NAMES, ...PROXY_CONTROL_NAMES].map((name) => name.toLowerCase()))('refuses %s in lower case on PUT /v1/endpoints/{id}/auth', async (headerName) => {
    const created = await partnerCall('POST', '/v1/endpoints', { url: PARTNER_URL, auth: { type: 'none' } });
    const { id } = created.json() as { id: string };
    const res = await partnerCall('PUT', `/v1/endpoints/${id}/auth`, { type: 'apiKey', headerName, key: 'k1' });
    expect(res.statusCode).toBe(400);
    expect((res.json() as ErrorBody).error.details?.map((detail) => detail.field)).toEqual(['headerName']);
    expect(svix.headersOf(partnerId, id)).toEqual({});
  });

  it('still accepts X-Partner-Key', async () => {
    const res = await partnerCall('POST', '/v1/endpoints', {
      url: PARTNER_URL,
      auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k1' },
    });
    expect(res.statusCode).toBe(201);
  });
});

describe('req-1302-portal-svix-consistency: a failed auth change keeps the old auth (AC-2)', () => {
  async function apiKeyEndpoint(): Promise<string> {
    const res = await partnerCall('POST', '/v1/endpoints', {
      url: PARTNER_URL,
      auth: { type: 'apiKey', headerName: 'X-Partner-Key', key: 'k1' },
    });
    expect(res.statusCode).toBe(201);
    return (res.json() as { id: string }).id;
  }

  it('restores the old metadata when the header write fails', async () => {
    await useApp(svix);
    const id = await apiKeyEndpoint();
    const metadataBefore = svix.endpointMetadataOf(partnerId, id);
    const headersBefore = svix.headersOf(partnerId, id);
    svix.failNextHeaderWrite();
    const res = await partnerCall('PUT', `/v1/endpoints/${id}/auth`, { type: 'bearer', token: 't1' });
    expectUpstream(res);
    expect(svix.endpointMetadataOf(partnerId, id)).toEqual(metadataBefore);
    expect(svix.headersOf(partnerId, id)).toEqual(headersBefore);
    const view = await partnerCall('GET', `/v1/endpoints/${id}`);
    expect((view.json() as { auth: unknown }).auth).toEqual({ type: 'apiKey', headerName: 'X-Partner-Key' });
  });

  it('leaves metadata and headers as they were when the metadata write fails', async () => {
    await useApp(svix);
    const id = await apiKeyEndpoint();
    const metadataBefore = svix.endpointMetadataOf(partnerId, id);
    const headersBefore = svix.headersOf(partnerId, id);
    svix.failNextEndpointMetadataWrite();
    const res = await partnerCall('PUT', `/v1/endpoints/${id}/auth`, { type: 'bearer', token: 't1' });
    expectUpstream(res);
    expect(svix.endpointMetadataOf(partnerId, id)).toEqual(metadataBefore);
    expect(svix.headersOf(partnerId, id)).toEqual(headersBefore);
  });

  it('logs one undo line when the metadata restore also fails, and the reply stays 502', async () => {
    await useApp(failingCalls(svix, 'setEndpointMetadata', [2]));
    const id = await apiKeyEndpoint();
    svix.failNextHeaderWrite();
    const res = await partnerCall('PUT', `/v1/endpoints/${id}/auth`, { type: 'bearer', token: 't1' });
    expectUpstream(res);
    const undo = lines.filter((line) => line.msg === UNDO_LINE);
    expect(undo).toHaveLength(1);
    expect(undo[0]?.operation).toBe('setEndpointMetadata');
    expect(undo[0]?.svixStatus).toBe(500);
    expect(rawLog).not.toContain(SVIX_FAULT_SENTINEL);
    expect(rawLog).not.toContain('t1');
  });
});

describe('req-1302-portal-svix-consistency: a failed onboarding leaves no application (AC-2)', () => {
  it('deletes the new application when the token hash write fails', async () => {
    app = portal(svix);
    svix.failNextApplicationMetadataWrite();
    const res = await onboard(app, 'Orphan');
    expectUpstream(res);
    expect(await svix.listApplications()).toEqual([]);
  });

  it('logs one undo line when the delete also fails, and the reply stays 502', async () => {
    app = portal(failingCalls(svix, 'deleteApplication', [1]));
    svix.failNextApplicationMetadataWrite();
    const res = await onboard(app, 'Orphan');
    expectUpstream(res);
    const undo = lines.filter((line) => line.msg === UNDO_LINE);
    expect(undo).toHaveLength(1);
    expect(undo[0]?.operation).toBe('deleteApplication');
    expect(undo[0]?.svixStatus).toBe(500);
    expect(rawLog).not.toContain(SVIX_FAULT_SENTINEL);
  });
});

describe('req-1302-portal-svix-consistency: the event types route lists its 502 (AC-3)', () => {
  it('answers 502 when Svix is down, and the contract lists 502 for listEventTypes', async () => {
    await useApp(svix);
    svix.setOutage(true);
    const res = await partnerCall('GET', '/v1/event-types');
    expectUpstream(res);

    const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8')) as {
      info: { version: string };
      paths: Record<string, Record<string, { operationId?: string; responses: Record<string, unknown> }>>;
    };
    const operation = contract.paths['/v1/event-types']?.['get'];
    expect(operation?.operationId).toBe('listEventTypes');
    expect(operation?.responses['502']).toEqual({ $ref: '#/components/responses/UpstreamError' });
    expect(contract.info.version).toBe('0.12.0');
  });
});
