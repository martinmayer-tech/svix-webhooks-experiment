// Module interface these tests import:
//
// ../../src/index.js
//   startTracing(serviceName: string, env: Record<string, string | undefined>, options?: { exporter?: SpanExporter }): Tracing
//     Tracing = { enabled: boolean; shutdown(): Promise<void> }
//     Throws an Error whose message names the bad variable.
//   tracingPlugin: a Fastify plugin that makes one server span per request
//   toXrayHeader(spanContext: SpanContext): string
//   fromXrayHeader(text: string | undefined): SpanContext | undefined
//
// ../../src/settings.js
//   loadTracingSettings(env): { enabled: false } | { enabled: true; endpoint: string; scheduledDelayMillis: number; maxExportBatchSize: number }

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { trace, TraceFlags, type SpanContext } from '@opentelemetry/api';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromXrayHeader, startTracing, toXrayHeader, tracingPlugin, type Tracing } from '../../src/index.js';
import { loadTracingSettings } from '../../src/settings.js';
import { CLIENT_SPAN_KIND, closedPortUrl, ERROR_STATUS_CODE, SERVER_SPAN_KIND, startOtlpSink, type OtlpSink } from './otlp-sink.js';

type Env = Record<string, string | undefined>;

const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';
const PARENT_SPAN_ID = 'b7ad6b7169203331';
const TRACEPARENT = `00-${TRACE_ID}-${PARENT_SPAN_ID}-01`;
const AUTHORIZATION = 'Bearer auth-secret-value';
const QUERY_SECRET = 't-secret';

const ALLOWLIST = new Set([
  'service.name',
  'http.request.method',
  'http.route',
  'http.response.status_code',
  'server.address',
  'server.port',
  'event.type',
  'event.id',
  'svix.message.id',
]);

const BAD_SETTINGS: { label: string; env: Env; variable: string }[] = [
  { label: 'endpoint ftp://x', env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'ftp://x' }, variable: 'OTEL_EXPORTER_OTLP_ENDPOINT' },
  { label: 'endpoint with credentials', env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://u:p@x' }, variable: 'OTEL_EXPORTER_OTLP_ENDPOINT' },
  { label: 'endpoint with a query', env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://x?a=1' }, variable: 'OTEL_EXPORTER_OTLP_ENDPOINT' },
  { label: 'endpoint that is not a URL', env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'not a url' }, variable: 'OTEL_EXPORTER_OTLP_ENDPOINT' },
  { label: 'endpoint with a fragment', env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://x#top' }, variable: 'OTEL_EXPORTER_OTLP_ENDPOINT' },
  {
    label: 'OTEL_SDK_DISABLED maybe',
    env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_SDK_DISABLED: 'maybe' },
    variable: 'OTEL_SDK_DISABLED',
  },
  {
    label: 'OTEL_BSP_SCHEDULE_DELAY abc',
    env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: 'abc' },
    variable: 'OTEL_BSP_SCHEDULE_DELAY',
  },
  {
    label: 'OTEL_BSP_SCHEDULE_DELAY 0',
    env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '0' },
    variable: 'OTEL_BSP_SCHEDULE_DELAY',
  },
  {
    label: 'OTEL_BSP_SCHEDULE_DELAY 60001',
    env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '60001' },
    variable: 'OTEL_BSP_SCHEDULE_DELAY',
  },
];

// Returns the message thrown by fn. Fails the test when fn does not throw.
function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected the call to throw');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check: () => boolean, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${timeoutMs} ms`);
    await sleep(20);
  }
}

let handle: Tracing | undefined;
let sink: OtlpSink | undefined;
const apps: FastifyInstance[] = [];

function start(env: Env): Tracing {
  handle = startTracing('core-api', env);
  return handle;
}

// The app a service would build: the plugin first, then its routes.
async function appWith(options: { plugin: boolean }): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  apps.push(app);
  if (options.plugin) await app.register(tracingPlugin);
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/items/:id', async (request) => {
    // A route that tries to record values outside the allowlist. The export filter drops them.
    trace.getActiveSpan()?.setAttribute('url.query', `token=${QUERY_SECRET}`);
    trace.getActiveSpan()?.setAttribute('http.request.header.authorization', AUTHORIZATION);
    return { id: (request.params as { id: string }).id };
  });
  app.get('/boom', async (_request, reply) => reply.code(503).send({ error: 'down' }));
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await handle?.shutdown();
  handle = undefined;
  await sink?.close();
  sink = undefined;
  vi.restoreAllMocks();
});

describe('req-801-tracing-package: AC-1 off by default, and bad values name the variable', () => {
  it('turns tracing off with no endpoint and keeps the /health reply as today', async () => {
    sink = await startOtlpSink();
    const tracing = start({});
    expect(tracing.enabled).toBe(false);

    const traced = await (await appWith({ plugin: true })).inject({ method: 'GET', url: '/health', headers: { traceparent: TRACEPARENT } });
    const plain = await (await appWith({ plugin: false })).inject({ method: 'GET', url: '/health', headers: { traceparent: TRACEPARENT } });

    expect(traced.statusCode).toBe(plain.statusCode);
    expect(traced.body).toBe(plain.body);
    expect(traced.headers['content-type']).toBe(plain.headers['content-type']);
    await tracing.shutdown();
    expect(sink.requestCount()).toBe(0);
  });

  it('turns tracing off with OTEL_SDK_DISABLED=true even with an endpoint, and sends nothing', async () => {
    sink = await startOtlpSink();
    const tracing = start({ OTEL_EXPORTER_OTLP_ENDPOINT: sink.url, OTEL_SDK_DISABLED: 'true', OTEL_BSP_SCHEDULE_DELAY: '50' });
    expect(tracing.enabled).toBe(false);

    const reply = await (await appWith({ plugin: true })).inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);
    expect(reply.json()).toEqual({ status: 'ok' });
    await sleep(200);
    await tracing.shutdown();
    expect(sink.requestCount()).toBe(0);
  });

  it('treats an empty endpoint as unset', () => {
    expect(start({ OTEL_EXPORTER_OTLP_ENDPOINT: '' }).enabled).toBe(false);
  });

  for (const { label, env, variable } of BAD_SETTINGS) {
    it(`throws for ${label}, naming ${variable}`, () => {
      expect(messageOf(() => startTracing('core-api', env))).toContain(variable);
    });
  }

  it('never echoes a credential from the endpoint', () => {
    const message = messageOf(() => startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel-user:otel-pass@x' }));
    expect(message).not.toContain('otel-user');
    expect(message).not.toContain('otel-pass');
  });

  it('accepts OTEL_SDK_DISABLED false and the delay edges 1 and 60000', () => {
    const endpoint = 'http://127.0.0.1:4318';
    expect(loadTracingSettings({ OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_SDK_DISABLED: 'false' }).enabled).toBe(true);
    expect(loadTracingSettings({ OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_BSP_SCHEDULE_DELAY: '1' })).toMatchObject({ scheduledDelayMillis: 1 });
    expect(loadTracingSettings({ OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_BSP_SCHEDULE_DELAY: '60000' })).toMatchObject({
      scheduledDelayMillis: 60000,
    });
  });

  it('batches every 500 ms by default, with at most 512 spans a batch (NFR-006)', () => {
    expect(loadTracingSettings({ OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318/' })).toEqual({
      enabled: true,
      endpoint: 'http://127.0.0.1:4318',
      scheduledDelayMillis: 500,
      maxExportBatchSize: 512,
    });
  });
});

describe('req-801-tracing-package: AC-2 server span with the allowlist', () => {
  beforeEach(async () => {
    sink = await startOtlpSink();
    start({ OTEL_EXPORTER_OTLP_ENDPOINT: sink.url, OTEL_BSP_SCHEDULE_DELAY: '50' });
  });

  it('sends one server span named by the route template that continues the traceparent', async () => {
    const app = await appWith({ plugin: true });
    const reply = await app.inject({
      method: 'GET',
      url: `/items/42?token=${QUERY_SECRET}`,
      headers: { traceparent: TRACEPARENT, authorization: AUTHORIZATION },
    });
    expect(reply.statusCode).toBe(200);
    await handle?.shutdown();

    const spans = sink!.spans().filter((span) => span.kind === SERVER_SPAN_KIND);
    expect(spans).toHaveLength(1);
    const [span] = spans;
    expect(span).toMatchObject({
      name: 'GET /items/:id',
      traceId: TRACE_ID,
      parentSpanId: PARENT_SPAN_ID,
      attributes: { 'http.route': '/items/:id', 'http.request.method': 'GET', 'http.response.status_code': 200 },
      resource: { 'service.name': 'core-api' },
    });
  });

  it('lets no secret, header, or query string reach the export, and keeps only allowlisted keys', async () => {
    const app = await appWith({ plugin: true });
    await app.inject({
      method: 'GET',
      url: `/items/42?token=${QUERY_SECRET}`,
      headers: { traceparent: TRACEPARENT, authorization: AUTHORIZATION },
    });
    await handle?.shutdown();

    const text = sink!.rawBodies().join('\n');
    expect(text).not.toContain(QUERY_SECRET);
    expect(text).not.toContain(AUTHORIZATION);
    expect(text).not.toContain('auth-secret-value');
    for (const span of sink!.spans()) {
      for (const key of [...Object.keys(span.attributes), ...Object.keys(span.resource)]) {
        expect(ALLOWLIST.has(key), `attribute ${key}`).toBe(true);
      }
    }
  });

  it('keeps the server span active in a handler that runs after a parsed body', async () => {
    const app = await appWith({ plugin: true });
    app.post('/events', async (request) => {
      trace.getActiveSpan()?.setAttribute('event.id', (request.body as { id: string }).id);
      return { ok: true };
    });
    await app.inject({ method: 'POST', url: '/events', payload: { id: 'evt-1' } });
    await handle?.shutdown();

    const [span] = sink!.spans().filter((each) => each.kind === SERVER_SPAN_KIND);
    expect(span).toMatchObject({ name: 'POST /events', attributes: { 'event.id': 'evt-1' } });
  });

  it('names a span for an unmatched route by its method alone', async () => {
    const app = await appWith({ plugin: true });
    const reply = await app.inject({ method: 'GET', url: '/no-such-route' });
    expect(reply.statusCode).toBe(404);
    await handle?.shutdown();

    const names = sink!.spans().filter((span) => span.kind === SERVER_SPAN_KIND).map((span) => span.name);
    expect(names).toEqual(['GET']);
  });

  it('sets the span status to error for a 5xx reply', async () => {
    const app = await appWith({ plugin: true });
    await app.inject({ method: 'GET', url: '/boom' });
    await handle?.shutdown();

    const [span] = sink!.spans().filter((each) => each.kind === SERVER_SPAN_KIND);
    expect(span).toMatchObject({ name: 'GET /boom', statusCode: ERROR_STATUS_CODE, attributes: { 'http.response.status_code': 503 } });
  });

  it('makes a client span for a fetch call and sends traceparent with the same trace id', async () => {
    const received: (string | undefined)[] = [];
    const downstream = createServer((request, response) => {
      received.push(request.headers.traceparent as string | undefined);
      response.end('ok');
    });
    await new Promise<void>((resolve) => downstream.listen(0, '127.0.0.1', resolve));
    const { port } = downstream.address() as AddressInfo;

    const app = await appWith({ plugin: true });
    app.get('/calls-out', async () => {
      const response = await fetch(`http://127.0.0.1:${port}/target?token=${QUERY_SECRET}`);
      return { status: response.status };
    });
    try {
      await app.inject({ method: 'GET', url: '/calls-out', headers: { traceparent: TRACEPARENT } });
    } finally {
      await new Promise<void>((resolve) => downstream.close(() => resolve()));
    }
    await handle?.shutdown();

    expect(received).toHaveLength(1);
    expect(received[0]).toMatch(new RegExp(`^00-${TRACE_ID}-[0-9a-f]{16}-01$`));
    const server = sink!.spans().find((span) => span.kind === SERVER_SPAN_KIND);
    const client = sink!.spans().find((span) => span.kind === CLIENT_SPAN_KIND);
    expect(client).toMatchObject({
      traceId: TRACE_ID,
      parentSpanId: server?.spanId,
      attributes: { 'server.address': '127.0.0.1', 'server.port': port, 'http.response.status_code': 200 },
    });
    expect(sink!.rawBodies().join('\n')).not.toContain(QUERY_SECRET);
  });

  it('starts a new trace with an X-Ray trace id when no traceparent arrives', async () => {
    const app = await appWith({ plugin: true });
    const before = Math.floor(Date.now() / 1000);
    await app.inject({ method: 'GET', url: '/health' });
    await handle?.shutdown();

    const [span] = sink!.spans();
    expect(span?.parentSpanId).toBeUndefined();
    const epochSeconds = Number.parseInt(span!.traceId.slice(0, 8), 16);
    expect(Math.abs(epochSeconds - before)).toBeLessThanOrEqual(5);
  });
});

describe('req-801-tracing-package: AC-3 collector down', () => {
  it('answers each request, logs one export warning, and shuts down within 2 s', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const endpoint = await closedPortUrl();
    start({ OTEL_EXPORTER_OTLP_ENDPOINT: endpoint, OTEL_BSP_SCHEDULE_DELAY: '50' });
    const app = await appWith({ plugin: true });

    for (let i = 0; i < 3; i += 1) {
      const reply = await app.inject({ method: 'GET', url: '/health' });
      expect(reply.statusCode).toBe(200);
      await sleep(120);
    }
    await waitFor(() => warn.mock.calls.length > 0, 3000);

    const startedAt = Date.now();
    await handle?.shutdown();
    expect(Date.now() - startedAt).toBeLessThan(2000);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(endpoint);
  });

  it('REQ-2702 AC-2: warns again after a minute while the collector stays down', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    start({ OTEL_EXPORTER_OTLP_ENDPOINT: await closedPortUrl(), OTEL_BSP_SCHEDULE_DELAY: '50' });
    const app = await appWith({ plugin: true });
    await app.inject({ method: 'GET', url: '/health' });
    await waitFor(() => warn.mock.calls.length === 1, 3000);

    const later = Date.now() + 60_000;
    const now = vi.spyOn(Date, 'now').mockImplementation(() => later);
    await app.inject({ method: 'GET', url: '/health' });
    await waitFor(() => warn.mock.calls.length === 2, 3000).finally(() => now.mockRestore());
  });
});

describe('req-801-tracing-package: X-Ray trace header helpers', () => {
  const spanContext: SpanContext = {
    traceId: '5759e988bd862e3fe1be46a994272793',
    spanId: '53995c3f42cd8ad8',
    traceFlags: TraceFlags.SAMPLED,
  };

  it('writes Root, Parent, and Sampled', () => {
    expect(toXrayHeader(spanContext)).toBe('Root=1-5759e988-bd862e3fe1be46a994272793;Parent=53995c3f42cd8ad8;Sampled=1');
  });

  it('reads a header back into the same span context', () => {
    expect(fromXrayHeader(toXrayHeader(spanContext))).toMatchObject({
      traceId: spanContext.traceId,
      spanId: spanContext.spanId,
      traceFlags: TraceFlags.SAMPLED,
      isRemote: true,
    });
  });

  it('returns undefined for a missing or malformed header', () => {
    expect(fromXrayHeader(undefined)).toBeUndefined();
    expect(fromXrayHeader('')).toBeUndefined();
    expect(fromXrayHeader('Root=1-xyz;Parent=53995c3f42cd8ad8;Sampled=1')).toBeUndefined();
    expect(fromXrayHeader('Root=1-5759e988-bd862e3fe1be46a994272793;Sampled=1')).toBeUndefined();
  });
});
