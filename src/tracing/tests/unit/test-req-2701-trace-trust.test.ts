// REQ-2701: a caller cannot hide its request from tracing, or join it to another trace (ADR-0064).
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startProcessSpan, startTracing, tracingPlugin, type Tracing } from '../../src/index.js';
import { InMemorySpanExporter, SpanKind, type ReadableSpan } from '../../src/testing.js';

const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';
const SPAN_ID = 'b7ad6b7169203331';
const HIDDEN = { traceparent: `00-${TRACE_ID}-${SPAN_ID}-00`, tracestate: 'vendor=secret-state' };
const PROXY = { 'x-forwarded-for': '198.51.100.7' };
const XRAY = { 'x-amzn-trace-id': `Root=1-${TRACE_ID.slice(0, 8)}-${TRACE_ID.slice(8)};Parent=${SPAN_ID};Sampled=0` };

describe('test-req-2701-trace-trust', () => {
  let exporter: InMemorySpanExporter;
  let tracing: Tracing;
  let app: FastifyInstance;
  let exported: ReadableSpan[];

  beforeEach(async () => {
    exporter = new InMemorySpanExporter();
    // The memory exporter forgets its spans at shutdown, so the test keeps a copy.
    exported = [];
    const keep = exporter.export.bind(exporter);
    exporter.export = (spans, done) => {
      exported.push(...spans);
      keep(spans, done);
    };
    tracing = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318' }, { exporter });
    app = Fastify({ logger: false });
    await app.register(tracingPlugin);
    app.get('/items', async () => ({ data: [] }));
  });
  afterEach(async () => {
    await app.close();
    await tracing.shutdown();
  });

  const spanOf = async (remoteAddress: string, headers: Record<string, string>) => {
    await app.inject({ method: 'GET', url: '/items', remoteAddress, headers });
    await tracing.shutdown();
    expect(exported).toHaveLength(1);
    return exported[0]!;
  };

  it.each([
    ['another host', '10.0.0.10', {}],
    ['another host by IPv6', '2001:db8::7', {}],
    ['a proxy on this host', '127.0.0.1', PROXY],
    ['a proxy that sends Forwarded', '127.0.0.1', { forwarded: 'for=198.51.100.7' }],
  ])('AC-1: a caller through %s gets a new trace with a link', async (_name, address, headers) => {
    const span = await spanOf(address, { ...HIDDEN, ...headers });
    expect(span.spanContext().traceId).not.toBe(TRACE_ID);
    expect(span.parentSpanContext).toBeUndefined();
    expect(span.links.map(({ context }) => [context.traceId, context.spanId])).toEqual([[TRACE_ID, SPAN_ID]]);
    expect(span.links[0]?.context.traceState).toBeUndefined();
  });

  it('AC-1: an X-Ray header hides nothing either', async () => {
    const span = await spanOf('10.0.0.10', XRAY);
    expect(span.spanContext().traceId).not.toBe(TRACE_ID);
    expect(span.links).toHaveLength(1);
  });

  it('AC-1: a bad or partial header makes no link', async () => {
    const span = await spanOf('10.0.0.10', { traceparent: 'nonsense', 'x-amzn-trace-id': 'Root=1-67891233-abcdef012345678912345678' });
    expect(span.links).toEqual([]);
  });

  it.each(['127.0.0.1', '127.0.0.2', '::1', '::ffff:127.0.0.1'])('AC-2: a caller at %s keeps its trace, and no flag hides it', async (address) => {
    const span = await spanOf(address, HIDDEN);
    expect(span.spanContext().traceId).toBe(TRACE_ID);
    expect(span.parentSpanContext?.spanId).toBe(SPAN_ID);
    expect(span.links).toEqual([]);
  });

  it('AC-2: a queue message with the flag off still gets its span', async () => {
    startProcessSpan({ id: 'evt-1', type: 'product.created' }, XRAY['x-amzn-trace-id']).end();
    await tracing.shutdown();
    expect(exported.map((span) => span.spanContext().traceId)).toEqual([TRACE_ID]);
  });

  it('AC-3: a failed call exports the error status and no message', async () => {
    const server = createServer((request) => request.socket.destroy());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/secret-path`).catch(() => undefined);
    server.close();
    await tracing.shutdown();
    const [span] = exported.filter(({ kind }) => kind === SpanKind.CLIENT);
    expect(span?.status).toEqual({ code: 2 });
    expect(JSON.stringify(span?.events)).not.toContain('secret-path');
  });
});
