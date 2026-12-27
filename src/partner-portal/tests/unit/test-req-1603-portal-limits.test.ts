// REQ-1603: the portal limits requests per address and per partner, and wrong tokens per address (ADR-0045).
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type AppOptions } from '../../src/app.js';
import { createFakeSvix, quietLogStream } from './fake-svix.js';

const OPERATOR_TOKEN = 'operator-test-token-0123456789abcdef';
const LIMITED = { error: { code: 'RATE_LIMITED', message: 'Too many requests.' } };

const apps: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function build(limits: AppOptions['limits']) {
  const svix = createFakeSvix();
  const state = { reads: 0, down: false };
  const readApplication = svix.getApplication.bind(svix);
  svix.getApplication = async (appId) => {
    state.reads += 1;
    if (state.down) throw new Error('svix is down');
    return readApplication(appId);
  };
  const app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream(), limits });
  apps.push(app);
  const get = (token: string, remoteAddress = '203.0.113.1', url = '/v1/endpoints') =>
    app.inject({ url, remoteAddress, headers: { authorization: `Bearer ${token}` } });
  const partner = async (name: string) => {
    const reply = await app.inject({
      method: 'POST',
      url: '/v1/partners',
      remoteAddress: '198.51.100.1',
      headers: { authorization: `Bearer ${OPERATOR_TOKEN}` },
      payload: { name },
    });
    expect(reply.statusCode).toBe(201);
    return (reply.json() as { token: string }).token;
  };
  return { get, partner, state };
}

const fakeToken = (n: number) => `pp.app_${String(n).padStart(6, '0')}.${'x'.repeat(43)}`;

describe('test-req-1603-portal-limits', () => {
  it('AC-1: fake tokens past 20 get 429 and cost no Svix read', async () => {
    const { get, partner, state } = build({});
    const token = await partner('Acme');
    state.reads = 0;
    for (let i = 0; i < 20; i += 1) expect((await get(fakeToken(i))).statusCode).toBe(401);
    expect(state.reads).toBe(20);
    for (let i = 20; i < 120; i += 1) {
      const refused = await get(fakeToken(i));
      expect(refused.statusCode).toBe(429);
      expect(refused.json()).toEqual(LIMITED);
      expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    }
    expect((await get(token)).statusCode).toBe(429);
    expect((await get(OPERATOR_TOKEN, '203.0.113.1', '/v1/partners')).statusCode).toBe(429);
    expect(state.reads).toBe(20);
    expect((await get(token, '203.0.113.2')).statusCode).toBe(200);
  });

  it('AC-1: wrong operator tokens count too', async () => {
    const { get } = build({ failures: 3 });
    for (let i = 0; i < 3; i += 1) expect((await get(`guess${i}`, '203.0.113.1', '/v1/partners')).statusCode).toBe(401);
    expect((await get(OPERATOR_TOKEN, '203.0.113.1', '/v1/partners')).statusCode).toBe(429);
  });

  // A web page on any site can make a browser send a request with no credential, so none may count (0000058 S-001).
  it('AC-1: calls with no token get 401 and never block the right one', async () => {
    const { get, partner } = build({});
    const token = await partner('Acme');
    for (const url of ['/v1/endpoints', '/v1/partners']) {
      for (let i = 0; i < 20; i += 1) {
        const reply = await apps[0]?.inject({ url, remoteAddress: '203.0.113.1' });
        expect(reply?.statusCode).toBe(401);
      }
    }
    expect((await get(token)).statusCode).toBe(200);
  });

  it('AC-2: a Svix fault is no failed credential', async () => {
    const { get, partner, state } = build({});
    const token = await partner('Acme');
    state.down = true;
    for (let i = 0; i < 30; i += 1) expect((await get(token)).statusCode).toBe(502);
    state.down = false;
    expect((await get(token)).statusCode).toBe(200);
  });

  it('AC-3: a partner meets its own limit over several addresses, and another partner does not', async () => {
    const { get, partner } = build({ requests: 4 });
    const [first, second] = [await partner('Acme'), await partner('Bolt')];
    for (let i = 1; i <= 4; i += 1) expect((await get(first, `203.0.113.${i}`)).statusCode).toBe(200);
    expect((await get(first, '203.0.113.9')).statusCode).toBe(429);
    expect((await get(second, '203.0.113.9')).statusCode).toBe(200);
  });

  it('an address over the request limit gets 429 on public routes, with nosniff, and /health answers', async () => {
    const { get } = build({ requests: 2 });
    expect((await get('x', '203.0.113.1', '/')).statusCode).toBe(200);
    expect((await get('x', '203.0.113.1', '/nope')).statusCode).toBe(404);
    const refused = await get('x', '203.0.113.1', '/');
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['x-content-type-options']).toBe('nosniff');
    expect((await get('x', '203.0.113.1', '/health')).statusCode).toBe(200);
  });
});
