// REQ-1506: a create whose Svix reply never arrives leaves nothing behind. The portal sends a random
// `uid` with each create and deletes by that `uid`, so the undo can match its own request only (ADR-0042).

import { createServer, type Server } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createPortalSvix } from '../../src/svix-api.js';
import { createFakeSvix, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const PARTNER_URL = 'https://hooks.partner-a.example/in';
const UNDO_LINE = 'webhook service undo failed';
const UNCONFIRMED_LINE = 'webhook service create unconfirmed';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const WAITS_MS = [0, 100, 200, 300];
const LAST_WAIT_MS = 300;
const LOST_AND_APPLIED = { ends: 'lost', applies: 'now' } as const;
const LOST_AND_HELD = { ends: 'lost', applies: 'held' } as const;
const NONE = { type: 'none' };
const BEARER = { type: 'bearer', token: 'secret-marker' };

type LogLine = Record<string, unknown> & { msg?: string; level: number };

let svix: FakeSvix;
let app: FastifyInstance;
let lines: LogLine[];
let rawLog: string;
let partner: { id: string; token: string };

function portal(undoWaitsMs?: number[]): FastifyInstance {
  const logStream = new Writable({
    write(chunk, _encoding, done) {
      rawLog += String(chunk);
      for (const line of String(chunk).split('\n')) if (line !== '') lines.push(JSON.parse(line) as LogLine);
      done();
    },
  });
  return buildApp({
    svix,
    operatorToken: OPERATOR_TOKEN,
    allowHttp: false,
    logStream,
    ...(undoWaitsMs === undefined ? {} : { undoWaitsMs }),
  });
}

/** Closes the present portal and starts one with other wait times over the same fake Svix. */
async function restart(undoWaitsMs?: number[]): Promise<void> {
  await app.close();
  app = portal(undoWaitsMs);
}

beforeEach(async () => {
  svix = createFakeSvix();
  lines = [];
  rawLog = '';
  app = portal(WAITS_MS);
  partner = (await onboard('Acme')).json() as { id: string; token: string };
});

afterEach(async () => {
  await app.close();
});

function onboard(name: string) {
  return app.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    payload: { name },
  });
}

function register(auth: Record<string, string> = NONE) {
  return app.inject({
    method: 'POST',
    url: '/v1/endpoints',
    headers: { authorization: `Bearer ${partner.token}` },
    payload: { url: PARTNER_URL, auth },
  });
}

const partnerNames = async () => (await svix.listApplications()).map((item) => item.name);
const undoLines = () => lines.filter((line) => line.msg === UNDO_LINE);
const unconfirmedLines = () => lines.filter((line) => line.msg === UNCONFIRMED_LINE);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check: () => boolean): Promise<void> {
  const end = Date.now() + 3000;
  while (!check()) {
    if (Date.now() > end) throw new Error('the condition was not met within 3 s');
    await sleep(2);
  }
}

function expectUpstream(reply: { statusCode: number; body: string; json: () => unknown }): void {
  expect(reply.statusCode).toBe(502);
  expect(reply.json()).toEqual({ error: { code: 'UPSTREAM_ERROR', message: 'The webhook service failed.' } });
}

/** No uid, secret, token, URL, or Svix fault text in the log. */
function expectCleanLog(): void {
  const uids = svix.createUids();
  expect(uids.length).toBeGreaterThan(0);
  for (const uid of uids) expect(rawLog).not.toContain(uid as string);
  for (const text of ['secret-marker', partner.token, OPERATOR_TOKEN, PARTNER_URL, SVIX_FAULT_SENTINEL, 'whsec_']) {
    expect(rawLog).not.toContain(text);
  }
}

describe('req-1506-portal-lost-replies: a lost create reply leaves nothing behind', () => {
  it('AC-1: each create sends its own random uid, and no reply holds it', async () => {
    const replies = [await register(), await register(), await onboard('Beta')];
    const uids = svix.createUids();
    expect(uids).toHaveLength(4);
    expect(new Set(uids).size).toBe(4);
    for (const uid of uids) {
      expect(uid).toMatch(UUID);
      for (const reply of replies) expect(reply.body).not.toContain(uid as string);
    }
  });

  it.each([
    ['auth none', NONE],
    ['a bearer token', BEARER],
  ])('AC-1: an endpoint with %s goes before the 502, and an older one with the same URL stays', async (_label, auth) => {
    const older = (await register()).json() as { id: string };
    svix.failNextCreate(LOST_AND_APPLIED);

    expectUpstream(await register(auth));
    expect(svix.endpointIds(partner.id)).toEqual([older.id]);

    const retry = await register(auth);
    expect(retry.statusCode).toBe(201);
    await sleep(LAST_WAIT_MS * 1.5);
    expect(svix.endpointIds(partner.id)).toEqual([older.id, (retry.json() as { id: string }).id]);
    expect(undoLines()).toEqual([]);
    expect(unconfirmedLines()).toEqual([]);
    expectCleanLog();
  });

  it('AC-1: a partner goes before the 502, and a retry makes exactly one', async () => {
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await onboard('Beta'));
    expect(await partnerNames()).toEqual(['Acme']);

    expect((await onboard('Beta')).statusCode).toBe(201);
    await sleep(LAST_WAIT_MS * 1.5);
    expect(await partnerNames()).toEqual(['Acme', 'Beta']);
    expect(undoLines()).toEqual([]);
    expect(unconfirmedLines()).toEqual([]);
  });

  it('AC-1: a 5xx status starts the undo as well', async () => {
    svix.failNextCreate({ ends: 500, applies: 'now' });
    expectUpstream(await register());
    expect(svix.endpointCount(partner.id)).toBe(0);
  });
});

describe('req-1506-portal-lost-replies: the undo deletes only what its own request made', () => {
  it('a retry that succeeds while the undo still runs keeps its endpoint', async () => {
    const older = (await register()).json() as { id: string };
    svix.failNextCreate(LOST_AND_HELD);
    expectUpstream(await register());
    const retry = (await register()).json() as { id: string };
    expect(svix.endpointCount(partner.id)).toBe(2);

    // Svix applies the lost create after the retry, so the leftover is the newest of three equal endpoints.
    svix.applyHeldCreates();
    expect(svix.endpointCount(partner.id)).toBe(3);
    await waitFor(() => svix.endpointCount(partner.id) === 2);
    await sleep(LAST_WAIT_MS * 1.5);

    expect(svix.endpointIds(partner.id)).toEqual([older.id, retry.id]);
    expect(unconfirmedLines()).toEqual([]);
  });

  it('a retry survives an undo that never finds its record', async () => {
    svix.failNextCreate({ ends: 'lost', applies: 'never' });
    expectUpstream(await register());
    const retry = (await register()).json() as { id: string };
    await waitFor(() => unconfirmedLines().length === 1);
    expect(svix.endpointIds(partner.id)).toEqual([retry.id]);
  });

  it('a partner retry with the same name keeps its account and its token', async () => {
    svix.failNextCreate(LOST_AND_HELD);
    expectUpstream(await onboard('Beta'));
    const retry = (await onboard('Beta')).json() as { id: string; token: string };
    svix.applyHeldCreates();
    await waitFor(() => svix.deleteCount() >= 2);
    await sleep(LAST_WAIT_MS * 1.5);

    expect((await svix.listApplications()).map((item) => item.id)).toEqual([partner.id, retry.id]);
    const list = await app.inject({ method: 'GET', url: '/v1/endpoints', headers: { authorization: `Bearer ${retry.token}` } });
    expect(list.statusCode).toBe(200);
  });

  it('two lost creates at once each delete their own record, and another request keeps its endpoint', async () => {
    svix.failNextCreate(LOST_AND_HELD);
    const first = register();
    await waitFor(() => svix.createUids().length === 2);
    svix.failNextCreate(LOST_AND_HELD);
    const second = register();
    await waitFor(() => svix.createUids().length === 3);
    const other = register();
    expectUpstream(await first);
    expectUpstream(await second);
    const kept = (await other).json() as { id: string };
    svix.applyHeldCreates();
    await waitFor(() => svix.endpointCount(partner.id) === 1);
    expect(svix.endpointIds(partner.id)).toEqual([kept.id]);
  });
});

describe('req-1506-portal-lost-replies: a create that Svix applies late', () => {
  it('AC-2: goes at the next try and logs no line', async () => {
    svix.failNextCreate(LOST_AND_HELD);
    expectUpstream(await register());
    expect(svix.deleteCount()).toBe(1);
    svix.applyHeldCreates();
    await waitFor(() => svix.endpointCount(partner.id) === 0);
    await sleep(LAST_WAIT_MS * 1.5);
    expect(svix.deleteCount()).toBe(2);
    expect(undoLines()).toEqual([]);
    expect(unconfirmedLines()).toEqual([]);
  });

  it('AC-2: four tries that all get 404 log one warning', async () => {
    svix.failNextCreate({ ends: 'lost', applies: 'never' });
    expectUpstream(await register());
    await waitFor(() => unconfirmedLines().length > 0);
    expect(svix.deleteCount()).toBe(4);
    expect(unconfirmedLines()).toHaveLength(1);
    expect(unconfirmedLines()[0]).toMatchObject({ level: 40, operation: 'createEndpoint', partnerId: partner.id });
    expect(undoLines()).toEqual([]);
    expectCleanLog();
  });

  it('AC-2: a create that Svix refused with 422 starts no undo', async () => {
    svix.failNextCreate({ ends: 422, applies: 'never' });
    expectUpstream(await register());
    svix.failNextCreate({ ends: 422, applies: 'never' });
    expectUpstream(await onboard('Beta'));
    await sleep(LAST_WAIT_MS * 1.5);
    expect(svix.deleteCount()).toBe(0);
    expect(unconfirmedLines()).toEqual([]);
  });

  it('AC-2: after a timeout the 502 goes out first, and the undo starts at the second wait', async () => {
    svix.failNextCreate({ ends: 'timeout', applies: 'now' });
    expectUpstream(await register());
    expect(svix.deleteCount()).toBe(0);
    const failed = lines.filter((line) => line.msg === 'webhook service call failed');
    expect(failed).toHaveLength(1);
    // The SDK timeout holds a legacy DOM code of 23. That is no Svix status.
    expect(failed[0]).not.toHaveProperty('svixStatus');
    await waitFor(() => svix.endpointCount(partner.id) === 0);
    expect(svix.deleteCount()).toBe(1);
  });

  it('the 502 waits at most 1 s for a first try that hangs', async () => {
    const release = svix.holdDeletes();
    svix.failNextCreate(LOST_AND_APPLIED);
    const started = Date.now();
    expectUpstream(await register());
    expect(Date.now() - started).toBeGreaterThanOrEqual(950);
    expect(Date.now() - started).toBeLessThan(1500);
    release();
    await waitFor(() => svix.endpointCount(partner.id) === 0);
  });

  it('the default schedule tries at once and again after 1 s', async () => {
    await restart();
    svix.failNextCreate(LOST_AND_HELD);
    const started = Date.now();
    expectUpstream(await register());
    expect(svix.deleteCount()).toBe(1);
    expect(Date.now() - started).toBeLessThan(500);
    svix.applyHeldCreates();
    await waitFor(() => svix.endpointCount(partner.id) === 0);
    expect(Date.now() - started).toBeGreaterThanOrEqual(950);
  });
});

describe('req-1506-portal-lost-replies: a failed undo shows in the log', () => {
  it('AC-3: a lost reply whose deletes all get 503 logs one line', async () => {
    svix.failDeletes(503);
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await register(BEARER));
    await waitFor(() => undoLines().length > 0);
    await sleep(LAST_WAIT_MS);
    expect(svix.deleteCount()).toBe(4);
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ level: 50, operation: 'deleteEndpoint', svixStatus: 503, partnerId: partner.id });
    expect(unconfirmedLines()).toEqual([]);
    expectCleanLog();
  });

  it('AC-3: a failed header write whose delete gets 503 logs one line', async () => {
    svix.failDeletes(503);
    svix.failNextHeaderWrite();
    expectUpstream(await register(BEARER));
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteEndpoint', svixStatus: 503, partnerId: partner.id });
    expectCleanLog();
  });

  it('AC-3: a failed token hash write whose delete gets 503 logs one line with the partner id', async () => {
    svix.failDeletes(503);
    svix.failNextApplicationMetadataWrite();
    expectUpstream(await onboard('Beta'));
    const left = (await svix.listApplications()).find((item) => item.name === 'Beta');
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteApplication', svixStatus: 503, partnerId: left?.id });
  });

  it('AC-3: a lost partner create logs the operation and no partner id', async () => {
    svix.failDeletes(503);
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await onboard('Beta'));
    await waitFor(() => undoLines().length === 1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteApplication', svixStatus: 503 });
    expect(undoLines()[0]).not.toHaveProperty('partnerId');
    expectCleanLog();
  });

  it('only the last try decides: 503 and then a delete logs nothing', async () => {
    svix.failDeletes(503);
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await register());
    svix.failDeletes(undefined);
    await waitFor(() => svix.endpointCount(partner.id) === 0);
    await sleep(LAST_WAIT_MS * 1.5);
    expect(undoLines()).toEqual([]);
    expect(unconfirmedLines()).toEqual([]);
  });
});

describe('req-1506-portal-lost-replies: a stop ends each open undo', () => {
  it('logs the undo whose last try failed, and tries no more', async () => {
    await restart([0, 60_000]);
    svix.failDeletes(503);
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await register());
    expect(undoLines()).toEqual([]);
    const started = Date.now();
    await app.close();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(svix.deleteCount()).toBe(1);
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteEndpoint', svixStatus: 503 });
  });

  it('tries an undo that never ran after a timeout once', async () => {
    await restart([0, 60_000]);
    svix.failNextCreate({ ends: 'timeout', applies: 'now' });
    expectUpstream(await onboard('Beta'));
    expect(svix.deleteCount()).toBe(0);
    await app.close();
    expect(svix.deleteCount()).toBe(1);
    expect(await partnerNames()).toEqual(['Acme']);
    expect(undoLines()).toEqual([]);
  });

  it('logs the warning for an undo whose last try got 404', async () => {
    await restart([0, 60_000]);
    svix.failNextCreate({ ends: 'lost', applies: 'never' });
    expectUpstream(await register());
    await app.close();
    expect(unconfirmedLines()).toHaveLength(1);
    expect(undoLines()).toEqual([]);
  });

  it('waits no longer than the 2 s bound for a try that hangs, and logs one line', async () => {
    const release = svix.holdDeletes();
    svix.failNextCreate(LOST_AND_APPLIED);
    expectUpstream(await register());
    const started = Date.now();
    await app.close();
    expect(Date.now() - started).toBeLessThan(2000);
    expect(undoLines()).toHaveLength(1);
    release();
    await sleep(20);
    expect(undoLines()).toHaveLength(1);
  });
});

describe('req-1506-portal-lost-replies: an auth change whose metadata write gets no answer', () => {
  async function changeAuth(fault: Error): Promise<{ id: string; writes: Record<string, string>[] }> {
    const { id } = (await register()).json() as { id: string };
    const write = svix.setEndpointMetadata.bind(svix);
    const writes: Record<string, string>[] = [];
    // The write lands in Svix, and its reply gets lost.
    svix.setEndpointMetadata = async (appId, endpointId, metadata) => {
      writes.push(metadata);
      await write(appId, endpointId, metadata);
      if (writes.length === 1) throw fault;
    };
    const reply = await app.inject({
      method: 'PUT',
      url: `/v1/endpoints/${id}/auth`,
      headers: { authorization: `Bearer ${partner.token}` },
      payload: BEARER,
    });
    expectUpstream(reply);
    return { id, writes };
  }

  it('writes the old metadata back', async () => {
    const { id, writes } = await changeAuth(new TypeError(`${SVIX_FAULT_SENTINEL}: fetch failed`));
    expect(writes).toHaveLength(2);
    expect(svix.endpointMetadataOf(partner.id, id)).toEqual({ authType: 'none' });
    expect(svix.headersOf(partner.id, id)).toEqual({});
    expect(undoLines()).toEqual([]);
  });

  it('starts no restore when Svix refused the write with a 4xx status', async () => {
    const { writes } = await changeAuth(Object.assign(new Error(SVIX_FAULT_SENTINEL), { code: 422 }));
    expect(writes).toHaveLength(1);
  });
});

describe('req-1506-portal-lost-replies: the Svix client sends the uid', () => {
  let server: Server;
  let requests: { method: string; path: string; uid: unknown }[];

  beforeEach(async () => {
    requests = [];
    // It drops each create after it read the body, and answers each delete with 204.
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => (body += chunk.toString()));
      request.on('end', () => {
        const uid = body === '' ? undefined : (JSON.parse(body) as { uid?: unknown }).uid;
        requests.push({ method: request.method ?? '', path: request.url ?? '', uid });
        if (request.method === 'POST') request.socket.destroy();
        else response.writeHead(204).end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('creates with the uid and deletes by it', async () => {
    const client = createPortalSvix(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, 'svix-token');
    const input = { url: PARTNER_URL, description: '', eventTypes: [], metadata: {}, disabled: false };
    await expect(client.createApplication('Acme', {}, 'uid-a')).rejects.toBeDefined();
    await expect(client.createEndpoint('app_1', input, 'uid-e')).rejects.toBeDefined();
    expect(await client.deleteApplication('uid-a')).toBe(true);
    expect(await client.deleteEndpoint('app_1', 'uid-e')).toBe(true);
    expect(requests).toEqual([
      { method: 'POST', path: '/api/v1/app', uid: 'uid-a' },
      { method: 'POST', path: '/api/v1/app/app_1/endpoint', uid: 'uid-e' },
      { method: 'DELETE', path: '/api/v1/app/uid-a', uid: undefined },
      { method: 'DELETE', path: '/api/v1/app/app_1/endpoint/uid-e', uid: undefined },
    ]);
  });
});

describe('req-1506-portal-lost-replies: a stop knows each create that is still in flight (S-001)', () => {
  const STOP_LIMIT_MS = 2000;

  /** Registers an endpoint over a real socket, so the client can leave before the reply. */
  async function registerRaw(auth: Record<string, string> = NONE): Promise<{ leave: () => void; reply: () => string }> {
    await app.listen({ port: 0, host: '127.0.0.1' });
    const socket = connect((app.server.address() as AddressInfo).port, '127.0.0.1');
    let text = '';
    socket.on('data', (chunk: Buffer) => (text += chunk.toString('latin1')));
    socket.on('error', () => undefined);
    const body = JSON.stringify({ url: PARTNER_URL, auth });
    socket.write(
      `POST /v1/endpoints HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${partner.token}\r\n` +
        `Content-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`,
    );
    return { leave: () => socket.destroy(), reply: () => text };
  }

  /** Lets the client leave once Svix has the create, then stops the portal. */
  async function leaveAndStop(leave: () => void): Promise<void> {
    await waitFor(() => svix.createUids().length === 2);
    leave();
    await sleep(20);
    const started = Date.now();
    await app.close();
    expect(Date.now() - started).toBeLessThan(STOP_LIMIT_MS);
  }

  it('deletes a stored record whose create never got its answer', async () => {
    const release = svix.holdCreateReplies();
    await leaveAndStop((await registerRaw()).leave);
    expect(svix.endpointCount(partner.id)).toBe(0);
    expect(svix.deleteCount()).toBe(1);
    expect([...undoLines(), ...unconfirmedLines()]).toEqual([]);
    release();
  });

  it('logs the warning when Svix holds no record yet', async () => {
    const release = svix.holdCreateReplies();
    svix.failNextCreate(LOST_AND_HELD);
    await leaveAndStop((await registerRaw()).leave);
    expect(unconfirmedLines()).toHaveLength(1);
    expect(unconfirmedLines()[0]).toMatchObject({ operation: 'createEndpoint', partnerId: partner.id });
    // The create fails after the stop. Its undo already has a line, so nothing more happens.
    release();
    await sleep(20);
    expect(svix.deleteCount()).toBe(1);
    expect([...undoLines(), ...unconfirmedLines()]).toHaveLength(1);
    expectCleanLog();
  });

  it.each([
    ['fails', () => svix.failDeletes(503), 503],
    ['hangs', () => void svix.holdDeletes(), undefined],
  ])('logs the failed line when the delete %s', async (_label, breakDeletes, svixStatus) => {
    svix.holdCreateReplies();
    breakDeletes();
    await leaveAndStop((await registerRaw()).leave);
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteEndpoint', partnerId: partner.id });
    expect(undoLines()[0]?.['svixStatus']).toBe(svixStatus);
  });

  it('deletes the record when the create loses its reply during the stop', async () => {
    const release = svix.holdCreateReplies();
    svix.failNextCreate({ ends: 'timeout', applies: 'now' });
    const { leave } = await registerRaw();
    setTimeout(release, 200);
    await leaveAndStop(leave);
    expect(svix.endpointCount(partner.id)).toBe(0);
    expect(svix.deleteCount()).toBe(1);
    expect([...undoLines(), ...unconfirmedLines()]).toEqual([]);
  });

  it('deletes an endpoint whose header write is still open', async () => {
    svix.setEndpointHeaders = () => new Promise(() => undefined);
    await leaveAndStop((await registerRaw(BEARER)).leave);
    expect(svix.endpointCount(partner.id)).toBe(0);
  });

  it('names the partner of an account whose token hash write is still open', async () => {
    svix.setApplicationMetadata = () => new Promise(() => undefined);
    svix.failDeletes(503);
    void onboard('Beta');
    await leaveAndStop(() => undefined);
    const left = (await svix.listApplications()).find((item) => item.name === 'Beta');
    expect(undoLines()).toHaveLength(1);
    expect(undoLines()[0]).toMatchObject({ operation: 'deleteApplication', svixStatus: 503, partnerId: left?.id });
  });

  it('keeps a record whose client waits through the stop and gets its 201', async () => {
    const release = svix.holdCreateReplies();
    const client = await registerRaw();
    await waitFor(() => svix.createUids().length === 2);
    const closing = app.close();
    await sleep(1300);
    release();
    await closing;
    await waitFor(() => client.reply() !== '');
    expect(client.reply()).toMatch(/^HTTP\/1\.1 201 /);
    expect(svix.endpointCount(partner.id)).toBe(1);
    expect(svix.deleteCount()).toBe(0);
  });

  it('sends no create once the stop has ended', async () => {
    const read = svix.getApplication.bind(svix);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let asked = false;
    svix.getApplication = async (id) => {
      asked = true;
      await gate;
      return read(id);
    };
    const { leave } = await registerRaw();
    await waitFor(() => asked);
    leave();
    await sleep(20);
    await app.close();
    release();
    await sleep(50);
    expect(svix.createUids()).toHaveLength(1);
  });
});
