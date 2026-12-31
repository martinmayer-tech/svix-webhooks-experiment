// REQ-2104: each endpoint view and the page list say whether an endpoint is disabled.

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createFakeSvix, quietLogStream, type FakeSvix } from './fake-svix.js';
import { createPartner, OPERATOR_TOKEN, send } from './portal-support.js';

let app: FastifyInstance;
let svix: FakeSvix;

beforeEach(() => {
  svix = createFakeSvix();
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: quietLogStream() });
});
afterEach(() => app.close());

describe('req-2104-disabled-mark: AC-1 each view holds disabled', () => {
  it('gives false after a registration, and true once Svix holds the endpoint disabled', async () => {
    const { id, token } = await createPartner(app);
    const register = (auth: object) =>
      send(app, 'POST', '/v1/endpoints', token, { url: 'https://hooks.example.com/', auth });
    const first = (await register({ type: 'none' })).json<{ id: string; disabled: boolean }>();
    const second = (await register({ type: 'bearer', token: 't' })).json<{ id: string; disabled: boolean }>();
    expect([first.disabled, second.disabled]).toEqual([false, false]);

    await svix.setEndpointDisabled(id, second.id, true);
    const list = (await send(app, 'GET', '/v1/endpoints', token)).json<{ data: { disabled: boolean }[] }>();
    expect(list.data.map((view) => view.disabled)).toEqual([false, true]);
    const one = await send(app, 'GET', `/v1/endpoints/${second.id}`, token);
    expect(one.json()).toMatchObject({ disabled: true });
    const changed = await send(app, 'PUT', `/v1/endpoints/${second.id}/auth`, token, { type: 'none' });
    expect(changed.json()).toMatchObject({ disabled: true });
  });
});

describe('req-2104-disabled-mark: AC-2 the page marks a disabled endpoint', () => {
  it('labels the disabled endpoint only', () => {
    const script = readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
    const context = { result: [] as string[], document: { addEventListener: () => undefined } };
    runInNewContext(
      `${script}
      const base = { url: 'https://a.example/', auth: { type: 'none' }, eventTypes: [] };
      result = [false, true].map((disabled) => endpointLabel({ ...base, disabled }));`,
      context,
    );
    expect(context.result[0]).toBe('https://a.example/ (No auth, all event types)');
    expect(context.result[1]).toBe(
      'https://a.example/ (No auth, all event types) Disabled. It gets no webhooks, and events of this time never arrive. Fix the receiver, and then turn it on.',
    );
  });
});
