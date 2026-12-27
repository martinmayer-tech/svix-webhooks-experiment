// REQ-2101: the portal refuses a host with any private address, or with none (ADR-0050).

import { createSocket, type Socket } from 'node:dgram';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp, type AppOptions } from '../../src/app.js';
import { createHostResolver, isPublicHost, type ResolveHost } from '../../src/host-lookup.js';
import { loadPortalSettings } from '../../src/settings.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

vi.unmock('node:dns/promises');

interface Reply {
  token?: string;
  error?: { details?: { field: string; message: string }[] };
}

const OPERATOR_TOKEN = 'operator-token-for-tests-0123456789abcdef';
const REFUSAL = { field: 'url', message: 'must name a host whose DNS addresses are all public' };

let app: FastifyInstance | undefined;
let dns: Socket | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
  dns?.close();
  dns = undefined;
});

async function start(options: Partial<AppOptions>): Promise<{ svix: FakeSvix; register: (url: string) => Promise<{ status: number; body: Reply }> }> {
  const svix = createFakeSvix();
  const portal = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream(), ...options });
  app = portal;
  const partner = await portal.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    payload: { name: 'Acme' },
  });
  const { token } = partner.json<{ token: string }>();
  return {
    svix,
    async register(url) {
      const reply = await portal.inject({
        method: 'POST',
        url: '/v1/endpoints',
        headers: { authorization: `Bearer ${token}` },
        payload: { url, auth: { type: 'none' } },
      });
      return { status: reply.statusCode, body: reply.json() };
    },
  };
}

const answering = (...addresses: string[]): ResolveHost => async () => addresses;

/** A DNS server on loopback. Its handler gives the reply bytes, or nothing for no answer. */
async function startDns(answer: (query: Buffer) => Buffer | undefined): Promise<string> {
  const socket = createSocket('udp4');
  socket.on('message', (query, from) => {
    const reply = answer(query);
    if (reply !== undefined) socket.send(reply, from.port, from.address);
  });
  socket.bind(0, '127.0.0.1');
  await once(socket, 'listening');
  dns = socket;
  return `127.0.0.1:${(socket.address() as AddressInfo).port}`;
}

/** Answers a query with a response code and one record per address that fits the query type. */
function reply(query: Buffer, code: number, v4: number[][] = [], v6: Buffer[] = []): Buffer {
  let end = 12;
  while (query[end] !== 0) end += (query[end] ?? 0) + 1;
  const question = query.subarray(12, end + 5);
  const type = query.readUInt16BE(end + 1);
  const records = (type === 1 ? v4.map((a) => Buffer.from(a)) : type === 28 ? v6 : []).map((data) => {
    const head = Buffer.from([0xc0, 0x0c, 0, type, 0, 1, 0, 0, 0, 60, 0, data.length]);
    return Buffer.concat([head, data]);
  });
  const header = Buffer.from([query[0] ?? 0, query[1] ?? 0, 0x81, 0x80 | code, 0, 1, 0, records.length, 0, 0, 0, 0]);
  return Buffer.concat([header, question, ...records]);
}

describe('req-2101-public-hosts: AC-1 a private address refuses the name', () => {
  it.each([
    ['one private address', ['10.0.0.5']],
    ['a public and a private address', ['93.184.215.14', '127.0.0.1']],
    ['the metadata address', ['169.254.169.254']],
    ['IPv6 loopback', ['::1']],
    ['a public IPv4 and a private IPv6 address', ['93.184.215.14', 'fd00::1']],
    ['an IPv4-mapped loopback address', ['::ffff:127.0.0.1']],
    ['a documentation address', ['2001:db8::1']],
    ['a later documentation address', ['3fff::1']],
    ['a benchmark address', ['2001:2::1']],
    ['an address outside the global range', ['5f00::1']],
    ['a 6to4 relay address', ['192.88.99.1']],
    ['text that is no address', ['not-an-address']],
  ])('refuses a name with %s, and sends Svix nothing', async (_label, addresses) => {
    const portal = await start({ resolveHost: answering(...addresses) });
    const { status, body } = await portal.register('https://hooks.example.com/in');
    expect(status).toBe(400);
    expect(body.error?.details).toEqual([REFUSAL]);
    expect(portal.svix.createUids()).toHaveLength(1);
  });

  it('accepts a name whose addresses are all public', async () => {
    const portal = await start({ resolveHost: answering('93.184.215.14', '2606:2800:21f:cb07:6820:80da:af6b:8b2c') });
    expect((await portal.register('https://hooks.example.com/in')).status).toBe(201);
  });

  it('asks DNS nothing for a public address in the URL', async () => {
    const resolveHost = vi.fn(answering());
    const portal = await start({ resolveHost });
    expect((await portal.register('https://93.184.215.14/')).status).toBe(201);
    expect((await portal.register('https://[2606:2800:21f:cb07:6820:80da:af6b:8b2c]/')).status).toBe(201);
    expect(resolveHost).not.toHaveBeenCalled();
  });
});

describe('req-2101-public-hosts: AC-2 any doubt refuses the name with the same text', () => {
  it.each<[string, ResolveHost]>([
    ['no address', answering()],
    ['a DNS fault', async () => Promise.reject(new Error('queryA ESERVFAIL internal.example'))],
  ])('refuses a name with %s', async (_label, resolveHost) => {
    const portal = await start({ resolveHost });
    const { status, body } = await portal.register('https://hooks.example.com/in');
    expect(status).toBe(400);
    expect(body.error?.details).toEqual([REFUSAL]);
  });

  it('reads both record types from a real DNS server', async () => {
    const server = await startDns((query) => reply(query, 0, [[93, 184, 215, 14]], [Buffer.from('00000000000000000000000000000001', 'hex')]));
    expect((await createHostResolver([server])('hooks.example.com')).sort()).toEqual(['93.184.215.14', '::1']);
  });

  it('accepts a name that has only IPv4 records', async () => {
    const server = await startDns((query) => reply(query, 0, [[93, 184, 215, 14]]));
    expect(await isPublicHost('hooks.example.com', createHostResolver([server]))).toBe(true);
  });

  it.each([
    ['an unknown name', 3],
    ['a server fault', 2],
  ])('refuses %s', async (_label, code) => {
    const server = await startDns((query) => reply(query, code));
    expect(await isPublicHost('hooks.example.com', createHostResolver([server]))).toBe(false);
  });

  it('refuses a name whose IPv6 query fails, although its IPv4 address is public', async () => {
    const server = await startDns((query) => {
      const isV4 = reply(query, 0, [[1, 1, 1, 1]]).readUInt16BE(6) === 1;
      return isV4 ? reply(query, 0, [[93, 184, 215, 14]]) : reply(query, 2);
    });
    expect(await isPublicHost('hooks.example.com', createHostResolver([server]))).toBe(false);
  });

  it('sends no more queries once one record type has failed', async () => {
    let queries = 0;
    const server = await startDns((query) => {
      queries += 1;
      return reply(query, 0, [[1, 1, 1, 1]]).readUInt16BE(6) === 1 ? reply(query, 2) : undefined;
    });
    expect(await isPublicHost('hooks.example.com', createHostResolver([server]))).toBe(false);
    const sent = queries;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(queries).toBe(sent);
  });

  it('gives up within 3 s on DNS servers that never answer', async () => {
    const server = await startDns(() => undefined);
    const started = performance.now();
    expect(await isPublicHost('hooks.example.com', createHostResolver([server, server, server]))).toBe(false);
    expect(performance.now() - started).toBeLessThan(3500);
  });
});

describe('req-2101-public-hosts: AC-3 http and private hosts have their own switches', () => {
  it('opens http only with PORTAL_ALLOW_HTTP', async () => {
    const portal = await start({ allowHttp: true, resolveHost: answering('93.184.215.14') });
    expect((await portal.register('http://127.0.0.1/')).status).toBe(400);
    expect((await portal.register('http://hooks.example.com/')).status).toBe(201);
  });

  it('opens private hosts and asks DNS nothing with PORTAL_ALLOW_PRIVATE_HOSTS', async () => {
    const resolveHost = vi.fn(answering());
    const portal = await start({ allowPrivateHosts: true, resolveHost });
    expect((await portal.register('https://127.0.0.1/')).status).toBe(201);
    expect((await portal.register('https://receiver.internal/')).status).toBe(201);
    expect((await portal.register('http://127.0.0.1/')).status).toBe(400);
    expect(resolveHost).not.toHaveBeenCalled();
  });

  it('reads the setting, which is off by default', () => {
    const env = { SVIX_SERVER_URL: 'http://127.0.0.1:8071', SVIX_AUTH_TOKEN: 'a', PORTAL_OPERATOR_TOKEN: OPERATOR_TOKEN };
    expect(loadPortalSettings(env).allowPrivateHosts).toBe(false);
    expect(loadPortalSettings({ ...env, PORTAL_ALLOW_PRIVATE_HOSTS: 'true' }).allowPrivateHosts).toBe(true);
    expect(() => loadPortalSettings({ ...env, PORTAL_ALLOW_PRIVATE_HOSTS: 'yes' })).toThrow(
      'PORTAL_ALLOW_PRIVATE_HOSTS must be true or false.',
    );
  });
});
