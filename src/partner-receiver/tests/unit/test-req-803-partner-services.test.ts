// Module interface these tests import:
//
// ../../src/app.js
//   buildApp(options: { settings: ReceiverSettings; logger?: Writable; now?: () => Date }): FastifyInstance
//     It registers tracingPlugin before its routes.
// ../../src/server.ts starts tracing as `partner-receiver` before buildApp, and exits with code 1
//   on a bad tracing value.
// @svix-webhooks-experiment/tracing
//   startTracing(serviceName, env, options?: { exporter?: SpanExporter }): Tracing

import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { SpanKind } from '@opentelemetry/api';
import { InMemorySpanExporter, type ReadableSpan } from '@opentelemetry/sdk-trace';
import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import type { FastifyInstance } from 'fastify';
import { Webhook } from 'svix';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

type Env = Record<string, string | undefined>;
type LogLine = Record<string, unknown> & { msg?: string };

const SERVICE_NAME = 'partner-receiver';
const RECEIVER_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const TRACING_ENV = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '10' };
const EVENT_KEYS = ['event.id', 'event.type', 'svix.message.id'];

let handle: Tracing | undefined;
const apps: FastifyInstance[] = [];

function baseEnv(overrides: Env = {}): Env {
  return {
    RECEIVER_SIGNING_SECRET: `whsec_${randomBytes(24).toString('base64')}`,
    RECEIVER_AUTH_TYPE: 'none',
    RECEIVER_READ_TOKEN: randomBytes(24).toString('base64url'),
    ...overrides,
  };
}

function traced(): InMemorySpanExporter {
  const exporter = new InMemorySpanExporter();
  handle = startTracing(SERVICE_NAME, TRACING_ENV, { exporter });
  return exporter;
}

function receiverFor(env: Env, logger?: Writable): FastifyInstance {
  const app = buildApp({ settings: loadSettings(env), logger });
  apps.push(app);
  return app;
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

async function spansNamed(exporter: InMemorySpanExporter, name: string, count: number): Promise<ReadableSpan[]> {
  const deadline = Date.now() + 3000;
  for (;;) {
    const spans = exporter.getFinishedSpans().filter((span) => span.name === name);
    if (spans.length >= count) return spans;
    if (Date.now() > deadline) throw new Error(`fewer than ${count} "${name}" spans in ${exporter.getFinishedSpans().map((s) => s.name).join(', ')}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function signedHeaders(secret: string, msgId: string, payload: string): Record<string, string> {
  const at = new Date();
  return {
    'content-type': 'application/json',
    'svix-id': msgId,
    'svix-timestamp': String(Math.floor(at.getTime() / 1000)),
    'svix-signature': new Webhook(secret).sign(msgId, at, payload),
  };
}

function productCreated(id: string): string {
  const stamp = '2026-12-19T09:00:00.000Z';
  return JSON.stringify({
    id,
    type: 'product.created',
    occurredAt: stamp,
    data: { id: randomUUID(), name: 'Trace Product', price: { amount: 990, currency: 'GBP' }, createdAt: stamp, updatedAt: stamp },
  });
}

function eventKeysOf(span: ReadableSpan): string[] {
  return Object.keys(span.attributes).filter((key) => EVENT_KEYS.includes(key));
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await handle?.shutdown();
  handle = undefined;
});

describe('req-803-partner-services: AC-1 the receiver under its own name', () => {
  it('req-803-partner-services: AC-1 exports one GET /health server span whose service.name is partner-receiver', async () => {
    const exporter = traced();
    const reply = await receiverFor(baseEnv()).inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);

    const [span] = await spansNamed(exporter, 'GET /health', 1);
    expect(span?.kind).toBe(SpanKind.SERVER);
    expect(span?.resource.attributes['service.name']).toBe(SERVICE_NAME);
  });

  it('req-803-partner-services: AC-1 the incoming request line carries trace_id and span_id, so the plugin loads before the routes', async () => {
    const exporter = traced();
    const lines: LogLine[] = [];
    await receiverFor(baseEnv(), lineStream(lines)).inject({ method: 'GET', url: '/health' });

    const [span] = await spansNamed(exporter, 'GET /health', 1);
    const incoming = lines.find((line) => line.msg === 'incoming request');
    expect(incoming?.['trace_id']).toBe(span?.spanContext().traceId);
    expect(incoming?.['span_id']).toBe(span?.spanContext().spanId);
  });

  it('req-803-partner-services: a bad tracing value stops server.ts with exit code 1 and names the variable', () => {
    const env = baseEnv({ PORT: String(40000 + Math.floor(Math.random() * 20000)), OTEL_SDK_DISABLED: 'maybe' });
    const clean = Object.fromEntries(Object.entries({ PATH: process.env.PATH, ...env }).filter(([, v]) => v !== undefined));
    const result = spawnSync(TSX_BIN, ['src/server.ts'], { cwd: RECEIVER_ROOT, env: clean as Record<string, string>, encoding: 'utf8', timeout: 15_000 });

    expect(result.status).toBe(1);
    expect(`${result.stdout ?? ''}${result.stderr ?? ''}`).toContain('OTEL_SDK_DISABLED');
  }, 30_000);
});

describe('req-803-partner-services: AC-2 receiver event attributes', () => {
  it('req-803-partner-services: AC-2 a verified delivery carries event.id, event.type, and svix.message.id, and a bad signature carries none', async () => {
    const exporter = traced();
    const env = baseEnv();
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const app = receiverFor(env);
    const eventId = randomUUID();
    const payload = productCreated(eventId);

    const good = await app.inject({ method: 'POST', url: '/webhooks', headers: signedHeaders(secret, 'msg_test1', payload), payload });
    expect(good.statusCode).toBe(204);
    const badPayload = productCreated(randomUUID());
    const badHeaders = { ...signedHeaders(secret, 'msg_test2', badPayload), 'svix-signature': 'v1,AAAA' };
    const bad = await app.inject({ method: 'POST', url: '/webhooks', headers: badHeaders, payload: badPayload });
    expect(bad.statusCode).toBe(401);

    const [first, second] = await spansNamed(exporter, 'POST /webhooks', 2);
    expect(first?.attributes).toMatchObject({ 'event.id': eventId, 'event.type': 'product.created', 'svix.message.id': 'msg_test1' });
    expect(eventKeysOf(second as ReadableSpan)).toEqual([]);
  });

  it('req-803-partner-services: AC-2 a signed delivery that fails the schema check carries none of the three attributes', async () => {
    const exporter = traced();
    const env = baseEnv();
    const payload = JSON.stringify({ id: randomUUID(), type: 'product.created', occurredAt: 'yesterday', data: {} });
    const reply = await receiverFor(env).inject({
      method: 'POST',
      url: '/webhooks',
      headers: signedHeaders(env.RECEIVER_SIGNING_SECRET as string, 'msg_schema1', payload),
      payload,
    });
    expect(reply.statusCode).toBe(400);

    const [span] = await spansNamed(exporter, 'POST /webhooks', 1);
    expect(eventKeysOf(span as ReadableSpan)).toEqual([]);
  });

  it('req-803-partner-services: AC-2 no span attribute holds the signing secret, the signature, or the read token', async () => {
    const exporter = traced();
    const env = baseEnv();
    const secret = env.RECEIVER_SIGNING_SECRET as string;
    const readToken = env.RECEIVER_READ_TOKEN as string;
    const app = receiverFor(env);
    const payload = productCreated(randomUUID());
    const headers = signedHeaders(secret, 'msg_test3', payload);
    await app.inject({ method: 'POST', url: '/webhooks', headers, payload });
    await app.inject({ method: 'GET', url: '/v1/events', headers: { authorization: `Bearer ${readToken}` } });

    await spansNamed(exporter, 'GET /v1/events', 1);
    const values = exporter.getFinishedSpans().flatMap((span) => Object.values(span.attributes).map(String));
    for (const secretValue of [secret, readToken, headers['svix-signature'] as string, payload]) {
      expect(values.some((value) => value.includes(secretValue))).toBe(false);
    }
  });
});
