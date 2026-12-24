// REQ-1204: the dispatcher answers a bad URL and an unknown path in the core-api error envelope.
//
// ../../src/app.js
//   buildApp(options?: { logger?: boolean | { level: string; stream: Writable } }): FastifyInstance

import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { startTracing, type Tracing, type TracingOptions } from '@svix-webhooks-experiment/tracing';
import { buildApp } from '../../src/app.js';

type SpanExporter = NonNullable<TracingOptions['exporter']>;
type FinishedSpan = Parameters<SpanExporter['export']>[0][number];

const BAD_URL = '/%E0%A4%A';
const LONG_PATH = `/${'a'.repeat(150)}`;
const ERROR_LEVEL = 50;

let app: FastifyInstance | undefined;
let tracing: Tracing | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
  await tracing?.shutdown();
  tracing = undefined;
});

function captureLog(): { stream: Writable; lines: Record<string, unknown>[] } {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const text of chunk.toString('utf8').split('\n')) {
        if (text.trim() !== '') lines.push(JSON.parse(text) as Record<string, unknown>);
      }
      done();
    },
  });
  return { stream, lines };
}

function recordingExporter(): SpanExporter & { spans: FinishedSpan[] } {
  const spans: FinishedSpan[] = [];
  return {
    spans,
    export(batch, resultCallback) {
      spans.push(...batch);
      resultCallback({ code: 0 });
    },
    shutdown: async () => undefined,
    forceFlush: async () => undefined,
  };
}

type Reply = Awaited<ReturnType<FastifyInstance['inject']>>;

function expectEnvelope(reply: Reply, status: number, code: string, message: string): void {
  expect(reply.statusCode).toBe(status);
  expect(reply.json()).toEqual({ error: { code, message } });
  expect(reply.headers['x-content-type-options']).toBe('nosniff');
  expect(String(reply.headers['content-type'])).toMatch(/^application\/json/);
}

describe('req-1204-framework-error-envelopes: dispatcher', () => {
  it('req-1204-framework-error-envelopes: AC-1 a bad URL gets 400 VALIDATION_ERROR and no echo of the path', async () => {
    app = buildApp({ logger: false });
    const reply = await app.inject({ method: 'GET', url: BAD_URL });

    expectEnvelope(reply, 400, 'VALIDATION_ERROR', 'The request cannot be read.');
    expect(reply.body).not.toContain('%E0%A4%A');
  });

  it('req-1204-framework-error-envelopes: AC-3 an unknown path gets 404 NOT_FOUND and /health still gets 200', async () => {
    app = buildApp({ logger: false });
    const missing = await app.inject({ method: 'GET', url: LONG_PATH });
    const health = await app.inject({ method: 'GET', url: '/health' });

    expectEnvelope(missing, 404, 'NOT_FOUND', 'No such route.');
    expect(missing.body).not.toContain('a'.repeat(150));
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: 'ok' });
  });

  it('req-1204-framework-error-envelopes: neither reply logs an error line or the raw path', async () => {
    const log = captureLog();
    app = buildApp({ logger: { level: 'info', stream: log.stream } });
    await app.inject({ method: 'GET', url: BAD_URL });
    await app.inject({ method: 'GET', url: LONG_PATH });

    expect(log.lines.filter((line) => (line.level as number) >= ERROR_LEVEL)).toEqual([]);
    const text = JSON.stringify(log.lines);
    expect(text).not.toContain('%E0%A4%A');
    expect(text).not.toContain('a'.repeat(150));
  });

  // Fastify builds a router error's request logger with its default factory, so the tracing
  // plugin starts no span for a bad URL. The unknown path span still ends with its status.
  it('req-1204-framework-error-envelopes: the unknown path span ends with 404 and a bad URL leaves no span', async () => {
    const exporter = recordingExporter();
    tracing = startTracing(
      'webhook-dispatcher',
      { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '10' },
      { exporter },
    );
    app = buildApp({ logger: false });
    await app.inject({ method: 'GET', url: BAD_URL });
    await app.inject({ method: 'GET', url: LONG_PATH });
    await tracing.shutdown();
    tracing = undefined;

    const statuses = exporter.spans.map((span) => span.attributes['http.response.status_code']);
    expect(statuses).toEqual([404]);
  });
});
