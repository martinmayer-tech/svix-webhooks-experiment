import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { isPrivateHost } from '../../src/private-hosts.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const EMOJI = '\u{1F600}';

interface ErrorBody {
  error: { code: string; details?: { field: string; message: string }[] };
}

let svix: FakeSvix;
let app: FastifyInstance;
let partner: { id: string; token: string };

function createPartner(name: string) {
  return app.inject({
    method: 'POST',
    url: '/v1/partners',
    headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
    payload: { name },
  });
}

async function start(allowHttp: boolean): Promise<void> {
  svix = createFakeSvix();
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp, allowPrivateHosts: allowHttp, logStream: quietLogStream() });
  partner = (await createPartner('Acme')).json() as { id: string; token: string };
}

afterEach(async () => {
  await app.close();
});

function register(url: string, description?: string) {
  return app.inject({
    method: 'POST',
    url: '/v1/endpoints',
    headers: { authorization: `Bearer ${partner.token}` },
    payload: { url, auth: { type: 'none' }, ...(description === undefined ? {} : { description }) },
  });
}

function fields(body: ErrorBody): string[] {
  return body.error.details?.map((d) => d.field) ?? [];
}

describe('req-1203-portal-input-limits: code point lengths', () => {
  it('AC-1: a name holds up to 100 code points', async () => {
    await start(false);
    expect((await createPartner(EMOJI.repeat(100))).statusCode).toBe(201);
    const res = await createPartner(EMOJI.repeat(101));
    expect(res.statusCode).toBe(400);
    expect(fields(res.json() as ErrorBody)).toContain('name');
  });

  it('AC-1: a description holds up to 200 code points', async () => {
    await start(false);
    expect((await register('https://hooks.example/in', EMOJI.repeat(200))).statusCode).toBe(201);
    const res = await register('https://hooks.example/in', EMOJI.repeat(201));
    expect(res.statusCode).toBe(400);
    expect(fields(res.json() as ErrorBody)).toContain('description');
  });
});

describe('req-1203-portal-input-limits: private hosts', () => {
  const PRIVATE_URLS = [
    'https://0x7f000001/',
    'https://2130706433/',
    'https://10.1.2.3/',
    'https://169.254.169.254/',
    'https://[::1]/',
    'https://[::ffff:127.0.0.1]/',
    'https://[fd00:ec2::254]/',
    'https://LOCALHOST./',
  ];

  it.each(PRIVATE_URLS)('AC-2: refuses %s with no Svix call', async (url) => {
    await start(false);
    const res = await register(url);
    expect(res.statusCode).toBe(400);
    const body = res.json() as ErrorBody;
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toContainEqual({
      field: 'url',
      message: 'must not name a loopback, private, or link-local host',
    });
    expect(svix.endpointCount(partner.id)).toBe(0);
  });

  it.each(['https://93.184.215.14/in', 'https://172.32.0.1/in'])('AC-3: accepts %s', async (url) => {
    await start(false);
    const res = await register(url);
    expect(res.statusCode).toBe(201);
    expect((res.json() as { url: string }).url).toBe(url);
  });

  it('AC-3: the switch opens loopback', async () => {
    await start(true);
    const res = await register('http://127.0.0.1:3810/webhooks');
    expect(res.statusCode).toBe(201);
    expect((res.json() as { url: string }).url).toBe('http://127.0.0.1:3810/webhooks');
  });

  it.each([
    '0.0.0.0',
    '100.64.0.1',
    '100.127.255.255',
    '127.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '[::]',
    '[::102:304]',
    '[fc00::1]',
    '[fe80::1]',
    '[febf::1]',
    '[::ffff:a01:203]',
    'a.localhost',
    'a.localhost.',
  ])('isPrivateHost(%s) is true', (host) => {
    expect(isPrivateHost(host)).toBe(true);
  });

  it.each([
    '1.0.0.0',
    '100.128.0.1',
    '100.63.255.255',
    '172.15.0.1',
    '192.169.0.1',
    '[2606:4700:4700::1111]',
    '[2001:4860:4860::8888]',
    '[2001:3::1]',
    '[2001:db9::1]',
    '[3fff:1000::1]',
    '[::ffff:808:808]',
    'hooks.example',
    'localhost.example',
  ])('isPrivateHost(%s) is false', (host) => {
    expect(isPrivateHost(host)).toBe(false);
  });

  it.each([
    '[64:ff9b::7f00:1]',
    '[64:ff9b::808:808]',
    '[64:ff9b:1::a00:1]',
    '[2002:a9fe:a9fe::]',
    '[2002:808:808::1]',
    '[2001:0:4136:e378:8000:63bf:80ff:fffe]',
    '[2001::1]',
    '[::ffff:0:7f00:1]',
    '[::ffff:0:808:808]',
  ])('S-001: an IPv6 translation form %s is private', (host) => {
    expect(isPrivateHost(host)).toBe(true);
  });

  it.each([
    '224.0.0.1',
    '239.255.255.255',
    '240.0.0.1',
    '255.255.255.255',
    '198.18.0.1',
    '198.19.255.255',
    '192.0.0.8',
    '192.0.2.1',
    '198.51.100.7',
    '203.0.113.9',
    '[fec0::1]',
    '[feff::1]',
    '[ff02::1]',
    '[100::1]',
    'localhost..',
    'a.localhost...',
    '127.0.0.1..',
    // Outside 2000::/3, or a special range inside it (ADR-0050).
    '[::1:0:0:1]',
    '[100:0:0:1::]',
    '[64:ff9b:2::1]',
    '[5f00::1]',
    '[1fff:ffff::1]',
    '[4000::1]',
    '[2001:db8::1]',
    '[2001:2::1]',
    '[3fff:fff::1]',
    '192.88.99.1',
    '[fe80::1%eth0]',
  ])('S-004: a special-purpose host %s is private', (host) => {
    expect(isPrivateHost(host)).toBe(true);
  });

  it.each(['198.17.255.255', '198.20.0.1', '192.0.1.1', '223.255.255.255', '192.88.98.1', '192.88.100.1', '[2003::1]', '[2000::]'])(
    'S-001 and S-004: the edge host %s stays public',
    (host) => {
      expect(isPrivateHost(host)).toBe(false);
    },
  );
});
