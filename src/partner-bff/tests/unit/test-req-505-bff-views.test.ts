// Interface under test (RED phase: the modules do not exist yet).
//
//   ../../src/settings.js exports loadSettings(env: Record<string, string | undefined>)
//     Returns { receiverUrl: string; receiverReadToken: string; allowedOrigin: string | undefined;
//               port: number; host: string }.
//     Throws an Error whose message names the missing or bad variable and never echoes a token value.
//
//   ../../src/app.js exports buildApp({ settings, fetch?, logger? })
//     settings: the object loadSettings returns.
//     fetch:    fetch-compatible (input: string | URL | Request, init?: { headers, signal }) => Promise<Response>.
//               Every receiver call goes through it. It must honour init.signal, as the real fetch does,
//               so the 2 s cap can abort a slow receiver reply.
//     logger:   a Fastify logger option (false, or { level, stream }).
//     Returns a FastifyInstance that is not listening; tests call app.inject and app.close.
//
// REGRESSION-CANDIDATE: covers BFF read-token secrecy, the upstream 502 mapping, and the CORS origin rule, tagged for human review

import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

const READ_TOKEN = 'bff-read-token-test-value-0123456789';
const RECEIVER_URL = 'https://receiver.test:3300';
const SITE_ORIGIN = 'http://site.test:5173';
const OTHER_ORIGIN = 'http://other.test:8080';
const CALLER_SENTINEL = 'caller-sentinel-credential-value';

const ALL_EVENT_TYPES = [
  'product.created',
  'product.updated',
  'product.deleted',
  'category.created',
  'category.updated',
  'category.deleted',
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'order.created',
  'order.status-changed',
] as const;

type Env = Record<string, string | undefined>;

interface StoredEvent {
  id: string;
  eventId: string;
  eventType: string;
  occurredAt: string;
  receivedAt: string;
  data: Record<string, unknown>;
}

interface WebhookView extends StoredEvent {
  resource: string;
  action: string;
  subjectId: string;
}

interface ListBody {
  data: WebhookView[];
  nextCursor: string | null;
}

interface SummaryBody {
  total: number;
  byEventType: Record<string, number>;
  lastReceivedAt: string | null;
}

interface ErrorBody {
  error: { code: string; message: string };
}

type FetchInput = string | URL | Request;
type FetchInit = { headers?: ConstructorParameters<typeof Headers>[0]; signal?: AbortSignal };

interface ReceiverCall {
  url: URL;
  headers: Headers;
}

interface FakeReceiver {
  fetch: (input: FetchInput, init?: FetchInit) => Promise<Response>;
  calls: ReceiverCall[];
}

type Handler = (url: URL, signal: AbortSignal | null | undefined) => Promise<Response> | Response;

const NOT_FOUND_BODY: ErrorBody = {
  error: { code: 'NOT_FOUND', message: 'No stored event has this id.' },
};

const AC1_EVENTS: StoredEvent[] = [
  storedEvent('msg_p1', 'product.created', '2026-12-13T03:00:00.000Z', { id: 'prod_1001' }),
  storedEvent('msg_o1', 'order.status-changed', '2026-12-13T03:10:00.000Z', {
    order: { id: 'ord_3001', status: 'shipped' },
  }),
  storedEvent('msg_c1', 'customer.deleted', '2026-12-13T03:05:00.000Z', { id: 'cus_2001' }),
];

function baseEnv(extra: Env = {}): Env {
  return { RECEIVER_URL, RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN, ...extra };
}

function storedEvent(
  id: string,
  eventType: string,
  receivedAt: string,
  data: Record<string, unknown>,
): StoredEvent {
  return { id, eventId: `evt_${id}`, eventType, occurredAt: receivedAt, receivedAt, data };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function newestFirst(events: StoredEvent[]): StoredEvent[] {
  return [...events].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

// Counts over the whole store, as the receiver reports them in each list reply (only types present).
function statsOf(events: StoredEvent[]): { total: number; byEventType: Record<string, number> } {
  const byEventType: Record<string, number> = {};
  for (const event of events) {
    byEventType[event.eventType] = (byEventType[event.eventType] ?? 0) + 1;
  }
  return { total: events.length, byEventType };
}

function fakeReceiver(handler: Handler): FakeReceiver {
  const calls: ReceiverCall[] = [];
  const fetch = async (input: FetchInput, init?: FetchInit): Promise<Response> => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    calls.push({ url, headers });
    return handler(url, init?.signal);
  };
  return { fetch, calls };
}

// A receiver that behaves like the real read API over the given store.
function storeReceiver(events: StoredEvent[]): FakeReceiver {
  return fakeReceiver((url) => {
    if (url.pathname === '/v1/events') {
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const eventType = url.searchParams.get('eventType');
      const matching = newestFirst(events).filter(
        (event) => eventType === null || event.eventType === eventType,
      );
      return json(200, {
        data: matching.slice(0, limit),
        nextCursor: matching.length > limit ? 'cursor-page-2' : null,
        stats: statsOf(events),
      });
    }
    const id = url.pathname.slice('/v1/events/'.length);
    const found = events.find((event) => event.id === id);
    return found ? json(200, found) : json(404, NOT_FOUND_BODY);
  });
}

function waitThenReply(ms: number, signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      resolve(json(200, { data: [], nextCursor: null, stats: { total: 0, byEventType: {} } }));
    }, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    });
  });
}

function captureSink(): { stream: Writable; text: () => string } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      chunks.push(String(chunk));
      done();
    },
  });
  return { stream, text: () => chunks.join('') };
}

const openApps: FastifyInstance[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    await openApps.pop()?.close();
  }
});

function startBff(
  receiver: FakeReceiver,
  env: Env = {},
  logger: false | { level: string; stream: Writable } = false,
): FastifyInstance {
  const app = signedIn(buildApp({ settings: loadSettings(baseEnv(env)), fetch: receiver.fetch, logger }));
  openApps.push(app);
  return app;
}

function expectNoToken(res: { body: string; headers: object }): void {
  expect(res.body).not.toContain(READ_TOKEN);
  expect(JSON.stringify(res.headers)).not.toContain(READ_TOKEN);
}

describe('req-501-receiver-settings-and-health: BFF AC-1 settings load with defaults', () => {
  it('req-505-bff-views: settings with RECEIVER_URL and RECEIVER_READ_TOKEN only give port 3400, host 127.0.0.1, and no allowed origin', () => {
    const settings = loadSettings(baseEnv());

    expect(settings).toMatchObject({
      receiverUrl: RECEIVER_URL,
      receiverReadToken: READ_TOKEN,
      port: 3400,
      host: '127.0.0.1',
    });
    expect(settings.allowedOrigin).toBeUndefined();
  });

  it('req-505-bff-views: settings with every variable set hold the given values', () => {
    const settings = loadSettings(
      baseEnv({ BFF_ALLOWED_ORIGIN: SITE_ORIGIN, PORT: '3450', HOST: '0.0.0.0' }),
    );

    expect(settings).toMatchObject({
      receiverUrl: RECEIVER_URL,
      receiverReadToken: READ_TOKEN,
      allowedOrigin: SITE_ORIGIN,
      port: 3450,
      host: '0.0.0.0',
    });
  });

  it('req-505-bff-views: settings accept a read token of exactly 32 characters', () => {
    const token = 'y'.repeat(32);

    expect(loadSettings(baseEnv({ RECEIVER_READ_TOKEN: token })).receiverReadToken).toBe(token);
  });
});

interface BadSetting {
  label: string;
  variable: string;
  env: Env;
  secret?: string;
}

const BAD_SETTINGS: BadSetting[] = [
  { label: 'a missing receiver URL', variable: 'RECEIVER_URL', env: { RECEIVER_URL: undefined } },
  { label: 'an empty receiver URL', variable: 'RECEIVER_URL', env: { RECEIVER_URL: '' } },
  { label: 'a receiver URL that is not a URL', variable: 'RECEIVER_URL', env: { RECEIVER_URL: 'not a url' } },
  { label: 'a relative receiver URL', variable: 'RECEIVER_URL', env: { RECEIVER_URL: '/relative/path' } },
  {
    label: 'a missing read token',
    variable: 'RECEIVER_READ_TOKEN',
    env: { RECEIVER_READ_TOKEN: undefined },
  },
  {
    label: 'a read token of 31 characters',
    variable: 'RECEIVER_READ_TOKEN',
    env: { RECEIVER_READ_TOKEN: 'x'.repeat(31) },
    secret: 'x'.repeat(31),
  },
  {
    label: 'an empty read token',
    variable: 'RECEIVER_READ_TOKEN',
    env: { RECEIVER_READ_TOKEN: '' },
  },
  { label: 'a PORT of abc', variable: 'PORT', env: { PORT: 'abc' } },
  { label: 'a PORT of 0', variable: 'PORT', env: { PORT: '0' } },
  { label: 'a PORT of 65536', variable: 'PORT', env: { PORT: '65536' } },
];

describe('req-501-receiver-settings-and-health: BFF AC-2 a missing or bad setting stops the start', () => {
  for (const setting of BAD_SETTINGS) {
    it(`req-505-bff-views: ${setting.label} throws an error that names ${setting.variable} and holds no token value`, () => {
      let message = '';
      try {
        loadSettings(baseEnv(setting.env));
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain(setting.variable);
      expect(message).not.toContain(READ_TOKEN);
      if (setting.secret) {
        expect(message).not.toContain(setting.secret);
      }
    });
  }
});

describe('req-501-receiver-settings-and-health: BFF AC-3 GET /health', () => {
  it('req-505-bff-views: GET /health returns 200 with status ok and calls no receiver', async () => {
    const receiver = storeReceiver(AC1_EVENTS);
    const app = startBff(receiver);

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
    expect(receiver.calls).toHaveLength(0);
  });
});

describe('req-505-bff-views: AC-1 views and summary', () => {
  it('req-505-bff-views: AC-1 the list shows each view newest first with resource, action, and subjectId', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });
    const body = res.json() as ListBody;

    expect(res.statusCode).toBe(200);
    expect(body.data.map((view) => view.id)).toEqual(['msg_o1', 'msg_c1', 'msg_p1']);
    expect(body.data[0]).toMatchObject({
      id: 'msg_o1',
      eventType: 'order.status-changed',
      resource: 'order',
      action: 'status-changed',
      subjectId: 'ord_3001',
    });
    expect(body.data[1]).toMatchObject({ resource: 'customer', action: 'deleted', subjectId: 'cus_2001' });
    expect(body.data[2]).toMatchObject({ resource: 'product', action: 'created', subjectId: 'prod_1001' });
  });

  it('req-505-bff-views: AC-1 the read of the order.status-changed view shows order, status-changed, and the order id', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks/msg_o1' });
    const view = res.json() as WebhookView;

    expect(res.statusCode).toBe(200);
    expect(view).toMatchObject({
      id: 'msg_o1',
      eventId: 'evt_msg_o1',
      eventType: 'order.status-changed',
      receivedAt: '2026-12-13T03:10:00.000Z',
      resource: 'order',
      action: 'status-changed',
      subjectId: 'ord_3001',
    });
  });

  it('req-505-bff-views: AC-1 the summary shows total 3, one count per type, and the newest receivedAt', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS));

    const res = await app.inject({ method: 'GET', url: '/v1/summary' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      total: 3,
      byEventType: {
        'product.created': 1,
        'order.status-changed': 1,
        'customer.deleted': 1,
      },
      lastReceivedAt: '2026-12-13T03:10:00.000Z',
    });
  });
});

describe('req-505-bff-views: AC-2 empty store and unknown id', () => {
  it('req-505-bff-views: AC-2 the list of an empty store is { data: [], nextCursor: null }', async () => {
    const app = startBff(storeReceiver([]));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: [], nextCursor: null });
  });

  it('req-505-bff-views: AC-2 the summary of an empty store is { total: 0, byEventType: {}, lastReceivedAt: null }', async () => {
    const app = startBff(storeReceiver([]));

    const res = await app.inject({ method: 'GET', url: '/v1/summary' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ total: 0, byEventType: {}, lastReceivedAt: null });
  });

  it('req-505-bff-views: AC-2 the read of unknown id msg_none is 404 with code NOT_FOUND', async () => {
    const app = startBff(storeReceiver([]));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks/msg_none' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('req-505-bff-views: AC-3 upstream faults and no token', () => {
  const ROUTES = [
    { label: 'the list', url: '/v1/webhooks' },
    { label: 'the read', url: '/v1/webhooks/msg_o1' },
    { label: 'the summary', url: '/v1/summary' },
  ];

  for (const route of ROUTES) {
    it(`req-505-bff-views: AC-3 a receiver 500 gives 502 UPSTREAM_ERROR on ${route.label}`, async () => {
      const app = startBff(fakeReceiver(() => json(500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } })));

      const res = await app.inject({ method: 'GET', url: route.url });

      expect(res.statusCode).toBe(502);
      expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
    });
  }

  it('req-505-bff-views: AC-3 a receiver reply other than 200 or 404, such as 401, gives 502 UPSTREAM_ERROR', async () => {
    const app = startBff(fakeReceiver(() => json(401, { error: { code: 'UNAUTHORIZED', message: 'no' } })));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
  });

  it('req-505-bff-views: AC-3 a network error from the receiver gives 502 UPSTREAM_ERROR', async () => {
    const app = startBff(
      fakeReceiver(() => {
        throw new TypeError('fetch failed');
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
  }, 10_000);

  it('req-505-bff-views: AC-3 a receiver reply that takes 3 s gives 502 UPSTREAM_ERROR within the 2 s cap', async () => {
    const app = startBff(fakeReceiver((_url, signal) => waitThenReply(3000, signal)));

    const started = Date.now();
    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });
    const elapsed = Date.now() - started;

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
    expect(elapsed).toBeLessThan(2900);
  }, 10_000);

  it('req-505-bff-views: AC-3 every upstream fault carries the same fixed message, with no receiver URL in it', async () => {
    const faults: FakeReceiver[] = [
      fakeReceiver(() => json(500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } })),
      fakeReceiver(() => {
        throw new TypeError('fetch failed');
      }),
      fakeReceiver((_url, signal) => waitThenReply(3000, signal)),
    ];
    const messages: string[] = [];

    for (const receiver of faults) {
      const app = startBff(receiver);
      const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });
      const body = res.json() as ErrorBody;
      messages.push(body.error.message);
    }

    expect(messages[0]).toBeTruthy();
    expect(new Set(messages).size).toBe(1);
    for (const message of messages) {
      expect(message).not.toContain('receiver.test');
      expect(message).not.toContain(READ_TOKEN);
    }
  }, 15_000);
});

describe('req-505-bff-views: webhook views map each event type', () => {
  const VIEW_CASES = [
    { eventType: 'product.created', data: { id: 'prod_1001' }, resource: 'product', action: 'created', subjectId: 'prod_1001' },
    { eventType: 'product.updated', data: { id: 'prod_1001' }, resource: 'product', action: 'updated', subjectId: 'prod_1001' },
    { eventType: 'product.deleted', data: { id: 'prod_1001' }, resource: 'product', action: 'deleted', subjectId: 'prod_1001' },
    { eventType: 'category.created', data: { id: 'cat_4001' }, resource: 'category', action: 'created', subjectId: 'cat_4001' },
    { eventType: 'category.updated', data: { id: 'cat_4001' }, resource: 'category', action: 'updated', subjectId: 'cat_4001' },
    { eventType: 'category.deleted', data: { id: 'cat_4001' }, resource: 'category', action: 'deleted', subjectId: 'cat_4001' },
    { eventType: 'customer.created', data: { id: 'cus_2001' }, resource: 'customer', action: 'created', subjectId: 'cus_2001' },
    { eventType: 'customer.updated', data: { id: 'cus_2001' }, resource: 'customer', action: 'updated', subjectId: 'cus_2001' },
    { eventType: 'customer.deleted', data: { id: 'cus_2001' }, resource: 'customer', action: 'deleted', subjectId: 'cus_2001' },
    { eventType: 'order.created', data: { id: 'ord_3002' }, resource: 'order', action: 'created', subjectId: 'ord_3002' },
    {
      eventType: 'order.status-changed',
      data: { order: { id: 'ord_3001' } },
      resource: 'order',
      action: 'status-changed',
      subjectId: 'ord_3001',
    },
  ];

  it('req-505-bff-views: the 11 event types are all covered by the view cases', () => {
    expect(VIEW_CASES.map((view) => view.eventType).sort()).toEqual([...ALL_EVENT_TYPES].sort());
  });

  for (const viewCase of VIEW_CASES) {
    it(`req-505-bff-views: ${viewCase.eventType} gives resource ${viewCase.resource}, action ${viewCase.action}, and subjectId ${viewCase.subjectId}`, async () => {
      const events = [storedEvent('msg_x1', viewCase.eventType, '2026-12-13T04:00:00.000Z', viewCase.data)];
      const app = startBff(storeReceiver(events));

      const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });
      const body = res.json() as ListBody;

      expect(res.statusCode).toBe(200);
      expect(body.data[0]).toMatchObject({
        resource: viewCase.resource,
        action: viewCase.action,
        subjectId: viewCase.subjectId,
      });
    });
  }
});

describe('req-505-bff-views: receiver calls', () => {
  it('req-505-bff-views: the list passes limit, cursor, and eventType through to the receiver', async () => {
    const receiver = storeReceiver(AC1_EVENTS);
    const app = startBff(receiver);

    const res = await app.inject({
      method: 'GET',
      url: '/v1/webhooks?limit=5&cursor=eyJzIjoxfQ&eventType=order.status-changed',
    });

    expect(res.statusCode).toBe(200);
    expect(receiver.calls).toHaveLength(1);
    const forwarded = receiver.calls[0]?.url.searchParams;
    expect(forwarded?.get('limit')).toBe('5');
    expect(forwarded?.get('cursor')).toBe('eyJzIjoxfQ');
    expect(forwarded?.get('eventType')).toBe('order.status-changed');
  });

  it('req-505-bff-views: the list passes the receiver nextCursor back unchanged', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS));

    const res = await app.inject({ method: 'GET', url: '/v1/webhooks?limit=1' });
    const body = res.json() as ListBody;

    expect(body.data).toHaveLength(1);
    expect(body.nextCursor).toBe('cursor-page-2');
  });

  it('req-505-bff-views: the summary makes one receiver call with limit 1', async () => {
    const receiver = storeReceiver(AC1_EVENTS);
    const app = startBff(receiver);

    await app.inject({ method: 'GET', url: '/v1/summary' });

    expect(receiver.calls).toHaveLength(1);
    expect(receiver.calls[0]?.url.pathname).toBe('/v1/events');
    expect(receiver.calls[0]?.url.searchParams.get('limit')).toBe('1');
  });

  it('req-505-bff-views: the read calls the receiver for the given id', async () => {
    const receiver = storeReceiver(AC1_EVENTS);
    const app = startBff(receiver);

    await app.inject({ method: 'GET', url: '/v1/webhooks/msg_o1' });

    expect(receiver.calls).toHaveLength(1);
    expect(receiver.calls[0]?.url.pathname).toBe('/v1/events/msg_o1');
  });

  const ROUTE_CALLS = [
    { label: 'the list', url: '/v1/webhooks' },
    { label: 'the read', url: '/v1/webhooks/msg_o1' },
    { label: 'the summary', url: '/v1/summary' },
  ];

  for (const route of ROUTE_CALLS) {
    it(`req-505-bff-views: ${route.label} sends Authorization Bearer with the read token to the receiver`, async () => {
      const receiver = storeReceiver(AC1_EVENTS);
      const app = startBff(receiver);

      await app.inject({ method: 'GET', url: route.url });

      expect(receiver.calls).toHaveLength(1);
      expect(receiver.calls[0]?.headers.get('authorization')).toBe(`Bearer ${READ_TOKEN}`);
    });
  }
});

describe('req-505-bff-views: summary counts', () => {
  it('req-505-bff-views: the summary counts each type over the whole store, with zero for absent types', async () => {
    const events = [
      storedEvent('msg_a', 'product.created', '2026-12-13T03:00:00.000Z', { id: 'prod_1' }),
      storedEvent('msg_b', 'product.created', '2026-12-13T03:01:00.000Z', { id: 'prod_2' }),
      storedEvent('msg_c', 'order.status-changed', '2026-12-13T03:02:00.000Z', { order: { id: 'ord_1' } }),
      storedEvent('msg_d', 'category.updated', '2026-12-13T03:03:00.000Z', { id: 'cat_1' }),
    ];
    const expected: Record<string, number> = {
      'product.created': 2,
      'order.status-changed': 1,
      'category.updated': 1,
    };
    const app = startBff(storeReceiver(events));

    const res = await app.inject({ method: 'GET', url: '/v1/summary' });
    const body = res.json() as SummaryBody;

    expect(res.statusCode).toBe(200);
    expect(body.total).toBe(4);
    for (const eventType of ALL_EVENT_TYPES) {
      expect(body.byEventType[eventType] ?? 0).toBe(expected[eventType] ?? 0);
    }
    expect(Object.keys(body.byEventType).sort()).toEqual(Object.keys(expected).sort());
  });
});

describe('req-505-bff-views: query validation', () => {
  const BAD_QUERIES = [
    { label: 'a limit of 0', query: 'limit=0' },
    { label: 'a limit of 101', query: 'limit=101' },
    { label: 'a limit of abc', query: 'limit=abc' },
    { label: 'a limit of 2.5', query: 'limit=2.5' },
    { label: 'an empty cursor', query: 'cursor=' },
    { label: 'a cursor of 201 characters', query: `cursor=${'c'.repeat(201)}` },
    { label: 'an eventType outside the 11 types', query: 'eventType=widget.created' },
  ];

  for (const bad of BAD_QUERIES) {
    it(`req-505-bff-views: ${bad.label} gives 400 VALIDATION_ERROR and makes no receiver call`, async () => {
      const receiver = storeReceiver(AC1_EVENTS);
      const app = startBff(receiver);

      const res = await app.inject({ method: 'GET', url: `/v1/webhooks?${bad.query}` });

      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
      expect(receiver.calls).toHaveLength(0);
    });
  }
});

describe('req-505-bff-views: the read token never reaches a reply', () => {
  const SCENARIOS = [
    {
      label: 'a list 200',
      receiver: () => storeReceiver(AC1_EVENTS),
      method: 'GET',
      url: '/v1/webhooks',
      status: 200,
    },
    {
      label: 'a read 200',
      receiver: () => storeReceiver(AC1_EVENTS),
      method: 'GET',
      url: '/v1/webhooks/msg_o1',
      status: 200,
    },
    {
      label: 'a read 404',
      receiver: () => storeReceiver(AC1_EVENTS),
      method: 'GET',
      url: '/v1/webhooks/msg_none',
      status: 404,
    },
    {
      label: 'a summary 200',
      receiver: () => storeReceiver(AC1_EVENTS),
      method: 'GET',
      url: '/v1/summary',
      status: 200,
    },
    {
      label: 'a list 502',
      receiver: () => fakeReceiver(() => json(500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } })),
      method: 'GET',
      url: '/v1/webhooks',
      status: 502,
    },
    {
      label: 'a list 400',
      receiver: () => storeReceiver(AC1_EVENTS),
      method: 'GET',
      url: '/v1/webhooks?limit=0',
      status: 400,
    },
  ];

  for (const scenario of SCENARIOS) {
    it(`req-505-bff-views: ${scenario.label} holds neither the read token in the body nor in any header`, async () => {
      const app = startBff(scenario.receiver());

      const res = await app.inject({ method: 'GET', url: scenario.url });

      expect(res.statusCode).toBe(scenario.status);
      expectNoToken(res);
    });
  }

  it('req-505-bff-views: the request log never holds an inbound authorization value', async () => {
    const sink = captureSink();
    const app = startBff(storeReceiver(AC1_EVENTS), {}, { level: 'info', stream: sink.stream });

    await app.inject({
      method: 'GET',
      url: '/v1/summary',
      headers: { authorization: `Bearer ${CALLER_SENTINEL}` },
    });
    // This call passes the token check, so the receiver call runs with the read token.
    expect((await app.inject({ method: 'GET', url: '/v1/summary' })).statusCode).toBe(200);

    expect(sink.text()).toContain('/v1/summary');
    expect(sink.text()).not.toContain(CALLER_SENTINEL);
    expect(sink.text()).not.toContain(READ_TOKEN);
    expect(sink.text()).not.toContain(SIGN_IN_TOKEN);
  });
});

describe('req-505-bff-views: CORS', () => {
  it('req-505-bff-views: with BFF_ALLOWED_ORIGIN unset, no reply carries Access-Control-Allow-Origin', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS));

    const res = await app.inject({
      method: 'GET',
      url: '/v1/summary',
      headers: { origin: SITE_ORIGIN },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('req-505-bff-views: with BFF_ALLOWED_ORIGIN set, a request from that origin gets exactly that origin back', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS), { BFF_ALLOWED_ORIGIN: SITE_ORIGIN });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/summary',
      headers: { origin: SITE_ORIGIN },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(SITE_ORIGIN);
  });

  it('req-505-bff-views: with BFF_ALLOWED_ORIGIN set, a request from another origin never gets that other origin back', async () => {
    const app = startBff(storeReceiver(AC1_EVENTS), { BFF_ALLOWED_ORIGIN: SITE_ORIGIN });

    const res = await app.inject({
      method: 'GET',
      url: '/v1/summary',
      headers: { origin: OTHER_ORIGIN },
    });

    expect(res.headers['access-control-allow-origin']).not.toBe(OTHER_ORIGIN);
  });
});

describe('req-505-bff-views: receiver stats outside the contract', () => {
  const BAD_STATS = [
    { label: 'a negative total', stats: { total: -1, byEventType: {} } },
    { label: 'a fractional total', stats: { total: 1.5, byEventType: { 'product.created': 1 } } },
    { label: 'a count for a type outside the 11 types', stats: { total: 1, byEventType: { 'widget.created': 1 } } },
    { label: 'a count of 0', stats: { total: 0, byEventType: { 'product.created': 0 } } },
    { label: 'a fractional count', stats: { total: 1, byEventType: { 'product.created': 0.5 } } },
  ];

  for (const bad of BAD_STATS) {
    it(`req-505-bff-views: receiver stats with ${bad.label} give the summary 502 UPSTREAM_ERROR`, async () => {
      const app = startBff(fakeReceiver(() => json(200, { data: [], nextCursor: null, stats: bad.stats })));

      const res = await app.inject({ method: 'GET', url: '/v1/summary' });

      expect(res.statusCode).toBe(502);
      expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
    });
  }
});

describe('req-505-bff-views: a slow receiver body', () => {
  it('req-505-bff-views: a receiver whose body takes 3 s after the status line gives 502 UPSTREAM_ERROR within the 2 s cap', async () => {
    const encoder = new TextEncoder();
    const app = startBff(
      fakeReceiver(() => {
        let timer: NodeJS.Timeout | undefined;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            timer = setTimeout(() => {
              controller.enqueue(encoder.encode(JSON.stringify({ data: [], nextCursor: null, stats: { total: 0, byEventType: {} } })));
              controller.close();
            }, 3000);
          },
          cancel() {
            clearTimeout(timer);
          },
        });
        return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
      }),
    );

    const started = Date.now();
    const res = await app.inject({ method: 'GET', url: '/v1/webhooks' });
    const elapsed = Date.now() - started;

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: 'UPSTREAM_ERROR' } });
    expect(elapsed).toBeLessThan(2900);
  }, 10_000);
});
