// Module interface these tests import:
//
// ../../src/app.js
//   buildApp(options: { settings: SiteSettings; logger?: false | { level; stream } }): FastifyInstance
//     It registers tracingPlugin before its routes.
// ../../src/server.ts starts tracing as `partner-site` before buildApp, and exits with code 1
//   on a bad tracing value.
// @svix-webhooks-experiment/tracing
//   startTracing(serviceName, env, options?: { exporter?: SpanExporter }): Tracing

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SpanKind } from '@opentelemetry/api';
import { InMemorySpanExporter, type ReadableSpan } from '@opentelemetry/sdk-trace';
import { startTracing, type Tracing } from '@svix-webhooks-experiment/tracing';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { loadSettings } from '../../src/settings.js';

const SERVICE_NAME = 'partner-site';
const SITE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TSX_BIN = fileURLToPath(new URL('../../../../node_modules/.bin/tsx', import.meta.url));
const TRACING_ENV = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_BSP_SCHEDULE_DELAY: '10' };
const BFF_URL = 'http://127.0.0.1:3400';

let handle: Tracing | undefined;
const apps: FastifyInstance[] = [];

function traced(): InMemorySpanExporter {
  const exporter = new InMemorySpanExporter();
  handle = startTracing(SERVICE_NAME, TRACING_ENV, { exporter });
  return exporter;
}

function siteApp(): FastifyInstance {
  const app = buildApp({ settings: loadSettings({ SITE_BFF_URL: BFF_URL }), logger: false });
  apps.push(app);
  return app;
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

describe('req-803-partner-services: AC-1 the site under its own name', () => {
  it('req-803-partner-services: AC-1 exports one GET /health server span whose service.name is partner-site', async () => {
    const exporter = traced();
    const reply = await siteApp().inject({ method: 'GET', url: '/health' });
    expect(reply.statusCode).toBe(200);

    const span = await spanWhere(exporter, 'GET /health', (each) => each.name === 'GET /health');
    expect(span.kind).toBe(SpanKind.SERVER);
    expect(span.resource.attributes['service.name']).toBe(SERVICE_NAME);
    expect(exporter.getFinishedSpans().filter((each) => each.name === 'GET /health')).toHaveLength(1);
  });

  it('req-803-partner-services: a bad tracing value stops server.ts with exit code 1 and names the variable', () => {
    const env = {
      PATH: process.env.PATH ?? '',
      SITE_BFF_URL: BFF_URL,
      PORT: String(40000 + Math.floor(Math.random() * 20000)),
      OTEL_SDK_DISABLED: 'maybe',
    };
    const result = spawnSync(TSX_BIN, ['src/server.ts'], { cwd: SITE_ROOT, env, encoding: 'utf8', timeout: 15_000 });

    expect(result.status).toBe(1);
    expect(`${result.stdout ?? ''}${result.stderr ?? ''}`).toContain('OTEL_SDK_DISABLED');
  }, 30_000);
});
