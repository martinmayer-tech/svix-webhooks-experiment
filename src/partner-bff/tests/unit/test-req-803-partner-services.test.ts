// Module interface these tests import:
//
// ../../src/app.js
//   buildApp(options: { settings: BffSettings; fetch?: FetchLike; logger?: false | { level; stream } }): FastifyInstance
//     It registers tracingPlugin before its routes. With no fetch option it calls the global fetch.
// ../../src/server.ts starts tracing as `partner-bff` before buildApp, and exits with code 1
//   on a bad tracing value.
// @svix-webhooks-experiment/tracing
//   startTracing(serviceName, env, options?: { exporter?: SpanExporter }): Tracing
//   tracingPlugin: the Fastify plugin that makes one server span per request.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { InMemorySpanExporter, SpanKind, type ReadableSpan } from '@svix-webhooks-experiment/tracing/testing';
import { startTracing, tracingPlugin, type Tracing } from '@svix-webhooks-experiment/tracing';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';
import { SIGN_IN_TOKEN, signedIn } from './support.js';

type LogLine = Record<string, unknown> & { msg?: string };

const SERVICE_NAME = 'partner-bff';
const BFF_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const TRACING_ENV = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '10' };
const READ_TOKEN = randomBytes(24).toString('base64url');

let handle: Tracing | undefined;
const apps: FastifyInstance[] = [];

function traced(): InMemorySpanExporter {
  const exporter = new InMemorySpanExporter();
  handle = startTracing(SERVICE_NAME, TRACING_ENV, { exporter });
  return exporter;
}

function bffFor(receiverUrl: string, logger: false | { level: string; stream: Writable } = false): FastifyInstance {
  const app = signedIn(buildApp({ settings: loadSettings({ RECEIVER_URL: receiverUrl, RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN }), logger }));
  apps.push(app);
  return app;
}

/** A receiver stand-in on loopback with the tracing plugin. It answers the list call with an empty page. */
async function startReceiverStandIn(): Promise<string> {
  const app = Fastify({ logger: false });
  apps.push(app);
  await app.register(tracingPlugin);
  app.get('/v1/events', async () => ({ data: [], nextCursor: null, stats: { total: 0, byEventType: {} } }));
  await app.listen({ port: 0, host: '127.0.0.1' });
  return `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
}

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

async function spanWhere(exporter: InMemorySpanExporter, label: string, match: (span: ReadableSpan) => boolean): Promise<ReadableSpan> {
  const deadline = Date.now() + 3000;
  for (;;) {
    const span = exporter.getFinishedSpans().find(match);
    if (span !== undefined) return span;
    if (Date.now() > deadline) throw new Error(`no ${label} span in ${exporter.getFinishedSpans().map((s) => s.name).join(', ')}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await handle?.shutdown();
  handle = undefined;
});

describe('req-803-partner-services: AC-1 the BFF under its own name', () => {
  it('req-803-partner-services: AC-1 exports one GET /health server span whose service.name is partner-bff', async () => {
    const exporter = traced();
    const reply = await bffFor('http://127.0.0.1:9').inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);

    const span = await spanWhere(exporter, 'GET /health', (each) => each.name === 'GET /health');
    expect(span.kind).toBe(SpanKind.SERVER);
    expect(span.resource.attributes['service.name']).toBe(SERVICE_NAME);
  });

  it('req-803-partner-services: AC-1 the incoming request line carries trace_id and span_id, so the plugin loads before the routes', async () => {
    const exporter = traced();
    const lines: LogLine[] = [];
    await bffFor('http://127.0.0.1:9', { level: 'info', stream: lineStream(lines) }).inject({ method: 'GET', url: '/health' });

    const span = await spanWhere(exporter, 'GET /health', (each) => each.name === 'GET /health');
    const incoming = lines.find((line) => line.msg === 'incoming request');
    expect(incoming?.['trace_id']).toBe(span.spanContext().traceId);
    expect(incoming?.['span_id']).toBe(span.spanContext().spanId);
  });

  it('req-803-partner-services: a bad tracing value stops server.ts with exit code 1 and names the variable', () => {
    const env = {
      PATH: process.env.PATH ?? '',
      RECEIVER_URL: 'http://127.0.0.1:9',
      RECEIVER_READ_TOKEN: READ_TOKEN, BFF_SIGN_IN_TOKEN: SIGN_IN_TOKEN,
      PORT: String(40000 + Math.floor(Math.random() * 20000)),
      OTEL_SDK_DISABLED: 'maybe',
    };
    const result = spawnSync(TSX_BIN, ['src/server.ts'], { cwd: BFF_ROOT, env, encoding: 'utf8', timeout: 15_000 });

    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    expect(result.status).toBe(1);
    expect(output).toContain('OTEL_SDK_DISABLED');
    expect(output).not.toContain(READ_TOKEN);
  }, 30_000);
});

describe('req-803-partner-services: AC-3 BFF read and receiver call in one trace', () => {
  it('req-803-partner-services: AC-3 the receiver server span joins the BFF trace under the BFF client span, with no read token in any attribute', async () => {
    const exporter = traced();
    const receiverUrl = await startReceiverStandIn();
    const reply = await bffFor(receiverUrl).inject({ method: 'GET', url: '/v1/webhooks' });
    expect(reply.statusCode).toBe(200);

    const bffServer = await spanWhere(exporter, 'BFF server', (each) => each.name === 'GET /v1/webhooks');
    const receiverServer = await spanWhere(exporter, 'receiver server', (each) => each.name === 'GET /v1/events');
    const bffClient = await spanWhere(exporter, 'BFF client', (each) => each.kind === SpanKind.CLIENT);

    expect(receiverServer.spanContext().traceId).toBe(bffServer.spanContext().traceId);
    expect(receiverServer.parentSpanContext?.spanId).toBe(bffClient.spanContext().spanId);
    expect(bffClient.parentSpanContext?.spanId).toBe(bffServer.spanContext().spanId);

    const values = exporter.getFinishedSpans().flatMap((span) => Object.values(span.attributes).map(String));
    expect(values.some((value) => value.includes(READ_TOKEN))).toBe(false);
  });
});
