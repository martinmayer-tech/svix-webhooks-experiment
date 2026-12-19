// Module interface these tests import:
//
// ../../src/app.js
//   buildApp(options: { svix: PortalSvix; operatorToken: string; allowHttp: boolean; logStream?: Writable }): FastifyInstance
//     It registers tracingPlugin before its routes.
// ../../src/svix-api.js
//   createPortalSvix(serverUrl: string, token: string): PortalSvix, built on the svix SDK.
// ../../src/server.ts starts tracing as `partner-portal` before buildApp, and exits with code 1
//   on a bad tracing value.
// @svix-webhooks-experiment/tracing
//   startTracing(serviceName, env, options?: { exporter?: SpanExporter }): Tracing

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { SpanKind } from '@opentelemetry/api';
import { InMemorySpanExporter, type ReadableSpan } from '@opentelemetry/sdk-trace';
import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { createPortalSvix } from '../../src/svix-api.js';
import type { PortalSvix } from '../../src/svix-port.js';
import { issuePartnerToken } from '../../src/tokens.js';
import { createFakeSvix, quietLogStream } from './fake-svix.js';

type LogLine = Record<string, unknown> & { msg?: string };

const SERVICE_NAME = 'partner-portal';
const PORTAL_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const TRACING_ENV = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '10' };
const OPERATOR_TOKEN = randomBytes(24).toString('base64url');
const SVIX_TOKEN = `svix-token-${randomBytes(12).toString('hex')}`;

let handle: Tracing | undefined;
let stub: Server | undefined;
const apps: FastifyInstance[] = [];

function traced(): InMemorySpanExporter {
  const exporter = new InMemorySpanExporter();
  handle = startTracing(SERVICE_NAME, TRACING_ENV, { exporter });
  return exporter;
}

function portalWith(svix: PortalSvix, logStream: Writable = quietLogStream()): FastifyInstance {
  const app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream });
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

async function spansWhere(exporter: InMemorySpanExporter, label: string, match: (span: ReadableSpan) => boolean): Promise<ReadableSpan[]> {
  const deadline = Date.now() + 3000;
  for (;;) {
    const spans = exporter.getFinishedSpans().filter(match);
    if (spans.length > 0) return spans;
    if (Date.now() > deadline) throw new Error(`no ${label} span in ${exporter.getFinishedSpans().map((s) => s.name).join(', ')}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** A Svix stand-in that answers 404 to every call, so the partner check refuses the token. */
async function startSvixStub(): Promise<string> {
  const server = createServer((_request, response) => {
    response.writeHead(404, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ code: 'not_found', detail: 'Entity not found' }));
  });
  stub = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  await handle?.shutdown();
  handle = undefined;
  await new Promise<void>((resolve) => (stub === undefined ? resolve() : stub.close(() => resolve())));
  stub = undefined;
});

describe('req-803-partner-services: AC-1 the portal under its own name', () => {
  it('req-803-partner-services: AC-1 exports one GET /health server span whose service.name is partner-portal', async () => {
    const exporter = traced();
    const reply = await portalWith(createFakeSvix()).inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);

    const [span] = await spansWhere(exporter, 'GET /health', (each) => each.name === 'GET /health');
    expect(span?.kind).toBe(SpanKind.SERVER);
    expect(span?.resource.attributes['service.name']).toBe(SERVICE_NAME);
  });

  it('req-803-partner-services: AC-1 the incoming request line carries trace_id and span_id, so the plugin loads before the routes', async () => {
    const exporter = traced();
    const lines: LogLine[] = [];
    await portalWith(createFakeSvix(), lineStream(lines)).inject({ method: 'GET', url: '/health' });

    const [span] = await spansWhere(exporter, 'GET /health', (each) => each.name === 'GET /health');
    const incoming = lines.find((line) => line.msg === 'incoming request');
    expect(incoming?.['trace_id']).toBe(span?.spanContext().traceId);
    expect(incoming?.['span_id']).toBe(span?.spanContext().spanId);
  });

  it('req-803-partner-services: a bad tracing value stops server.ts with exit code 1 and names the variable', () => {
    const env = {
      PATH: process.env.PATH ?? '',
      PORTAL_OPERATOR_TOKEN: OPERATOR_TOKEN,
      SVIX_SERVER_URL: 'http://127.0.0.1:9',
      SVIX_AUTH_TOKEN: SVIX_TOKEN,
      PORT: String(40000 + Math.floor(Math.random() * 20000)),
      OTEL_SDK_DISABLED: 'maybe',
    };
    const result = spawnSync(TSX_BIN, ['src/server.ts'], { cwd: PORTAL_ROOT, env, encoding: 'utf8', timeout: 15_000 });

    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    expect(result.status).toBe(1);
    expect(output).toContain('OTEL_SDK_DISABLED');
    expect(output).not.toContain(SVIX_TOKEN);
  }, 30_000);
});

describe('req-803-partner-services: the portal Svix calls', () => {
  it('req-803-partner-services: a Svix SDK call makes a client span under the portal request span, with no token in it', async () => {
    const exporter = traced();
    const svixUrl = await startSvixStub();
    const partnerToken = issuePartnerToken('app_trace1').token;
    const reply = await portalWith(createPortalSvix(svixUrl, SVIX_TOKEN)).inject({
      method: 'GET',
      url: '/v1/event-types',
      headers: { authorization: `Bearer ${partnerToken}` },
    });
    expect(reply.statusCode).toBe(401);

    const [server] = await spansWhere(exporter, 'GET /v1/event-types', (each) => each.name === 'GET /v1/event-types');
    const [client] = await spansWhere(exporter, 'client', (each) => each.kind === SpanKind.CLIENT);
    expect(client?.spanContext().traceId).toBe(server?.spanContext().traceId);
    expect(client?.parentSpanContext?.spanId).toBe(server?.spanContext().spanId);

    const values = exporter.getFinishedSpans().flatMap((span) => Object.values(span.attributes).map(String));
    for (const secretValue of [SVIX_TOKEN, partnerToken, OPERATOR_TOKEN]) {
      expect(values.some((value) => value.includes(secretValue))).toBe(false);
    }
  });
});
