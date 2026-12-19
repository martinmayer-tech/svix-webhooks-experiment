// Module interface these tests import:
//
// ../../src/index.js
//   startTracing(serviceName, env, options?: { exporter?: SpanExporter }): Tracing
//   tracingPlugin: a Fastify plugin that binds trace_id and span_id to the request logger.
//     A service registers it with `await app.register(tracingPlugin)` before it declares its routes.

import { Writable } from 'node:stream';
import { InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { startTracing, tracingPlugin, type Tracing } from '../../src/index.js';

type LogLine = Record<string, unknown> & { msg?: string };

const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
const TRACEPARENT = `00-${TRACE_ID}-00f067aa0ba902b7-01`;
const ENDPOINT = 'http://127.0.0.1:4318';

let handle: Tracing | undefined;
const apps: FastifyInstance[] = [];

function lineStream(lines: LogLine[]): Writable {
  return new Writable({
    write(chunk: Buffer, _encoding, callback) {
      for (const text of chunk.toString('utf8').split('\n')) {
        if (text.trim() !== '') lines.push(JSON.parse(text) as LogLine);
      }
      callback();
    },
  });
}

async function appWith(options: { plugin: boolean; lines: LogLine[] }): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: 'info', stream: lineStream(options.lines) } });
  apps.push(app);
  if (options.plugin) await app.register(tracingPlugin);
  app.get('/health', async () => ({ status: 'ok' }));
  app.get('/runs', async (request) => {
    request.log.info('route ran');
    return { ran: true };
  });
  return app;
}

async function waitFor(check: () => boolean, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function lineWith(lines: LogLine[], msg: string): LogLine {
  const line = lines.find((each) => each.msg === msg);
  if (line === undefined) throw new Error(`no "${msg}" line in ${JSON.stringify(lines)}`);
  return line;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await handle?.shutdown();
  handle = undefined;
});

describe('req-804-log-correlation: AC-1 request lines carry the ids', () => {
  it('puts the traceparent trace id and the server span id on both request lines', async () => {
    const exporter = new InMemorySpanExporter();
    handle = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT, OTEL_BSP_SCHEDULE_DELAY: '10' }, { exporter });
    const lines: LogLine[] = [];
    const app = await appWith({ plugin: true, lines });

    await app.inject({ method: 'GET', url: '/health', headers: { traceparent: TRACEPARENT } });
    // The in-memory exporter clears its spans on shutdown, so the test waits for the batch instead.
    await waitFor(() => exporter.getFinishedSpans().length > 0, 2000);

    const [span] = exporter.getFinishedSpans();
    expect(span).toBeDefined();
    const spanId = span!.spanContext().spanId;
    for (const msg of ['incoming request', 'request completed']) {
      expect(lineWith(lines, msg)).toMatchObject({ trace_id: TRACE_ID, span_id: spanId });
    }
    expect(spanId).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('req-804-log-correlation: AC-2 route lines carry the same ids', () => {
  it('puts the same trace_id and span_id on a route line as on its request completed line', async () => {
    handle = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT }, { exporter: new InMemorySpanExporter() });
    const lines: LogLine[] = [];
    const app = await appWith({ plugin: true, lines });

    await app.inject({ method: 'GET', url: '/runs' });

    const routeLine = lineWith(lines, 'route ran');
    const completed = lineWith(lines, 'request completed');
    expect(routeLine.trace_id).toMatch(/^[0-9a-f]{32}$/);
    expect(routeLine.span_id).toMatch(/^[0-9a-f]{16}$/);
    expect({ trace_id: routeLine.trace_id, span_id: routeLine.span_id }).toEqual({
      trace_id: completed.trace_id,
      span_id: completed.span_id,
    });
  });

  it('adds no field other than trace_id and span_id to a request line', async () => {
    handle = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT }, { exporter: new InMemorySpanExporter() });
    const traced: LogLine[] = [];
    const plain: LogLine[] = [];
    await (await appWith({ plugin: true, lines: traced })).inject({ method: 'GET', url: '/runs', headers: { traceparent: TRACEPARENT } });
    await (await appWith({ plugin: false, lines: plain })).inject({ method: 'GET', url: '/runs', headers: { traceparent: TRACEPARENT } });

    for (const msg of ['incoming request', 'route ran', 'request completed']) {
      const extra = Object.keys(lineWith(traced, msg)).filter((key) => !(key in lineWith(plain, msg)));
      expect(extra.sort()).toEqual(['span_id', 'trace_id']);
    }
  });
});

describe('req-804-log-correlation: a plugin registered after the routes', () => {
  it('still binds the ids from onRequest on, for the route line and the request completed line', async () => {
    handle = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT }, { exporter: new InMemorySpanExporter() });
    const lines: LogLine[] = [];
    const app = Fastify({ logger: { level: 'info', stream: lineStream(lines) } });
    apps.push(app);
    app.get('/runs', async (request) => {
      request.log.info('route ran');
      return { ran: true };
    });
    // Not awaited, as a synchronous buildApp would do. The route keeps Fastify's own logger factory.
    void app.register(tracingPlugin);

    await app.inject({ method: 'GET', url: '/runs', headers: { traceparent: TRACEPARENT } });

    expect(lineWith(lines, 'incoming request')).not.toHaveProperty('trace_id');
    const completed = lineWith(lines, 'request completed');
    expect(completed.trace_id).toBe(TRACE_ID);
    expect(lineWith(lines, 'route ran')).toMatchObject({ trace_id: TRACE_ID, span_id: completed.span_id });
  });
});

describe('req-804-log-correlation: AC-3 tracing off keeps today\'s lines', () => {
  it('writes lines with the same keys as an app without the plugin, and no trace_id or span_id', async () => {
    handle = startTracing('core-api', {});
    const traced: LogLine[] = [];
    const plain: LogLine[] = [];
    await (await appWith({ plugin: true, lines: traced })).inject({ method: 'GET', url: '/health', headers: { traceparent: TRACEPARENT } });
    await (await appWith({ plugin: false, lines: plain })).inject({ method: 'GET', url: '/health', headers: { traceparent: TRACEPARENT } });

    expect(traced.map((line) => line.msg)).toEqual(plain.map((line) => line.msg));
    traced.forEach((line, index) => {
      expect(line).not.toHaveProperty('trace_id');
      expect(line).not.toHaveProperty('span_id');
      expect(Object.keys(line).sort()).toEqual(Object.keys(plain[index] ?? {}).sort());
    });
  });
});
