import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { context, trace } from '@opentelemetry/api';
import { afterEach, describe, expect, it } from 'vitest';
import { recordDeliveryAttributes, startTracing, type Tracing } from '../../src/index.js';
import { InMemorySpanExporter, SpanKind } from '../../src/testing.js';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../..');
/** Keeps its spans through shutdown, so the test reads them after the flush. */
class KeepingExporter extends InMemorySpanExporter {
  override shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

const SERVICES = ['core-api', 'webhook-dispatcher', 'partner-portal', 'partner-receiver', 'partner-bff', 'partner-site'];

function typeScriptFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules') return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return typeScriptFiles(path);
    return /\.(ts|mts)$/.test(name) ? [path] : [];
  });
}

describe('req-803-partner-services: services reach OpenTelemetry through the tracing package only', () => {
  let tracing: Tracing | undefined;

  afterEach(async () => {
    await tracing?.shutdown();
    tracing = undefined;
  });

  it('no service file imports an @opentelemetry package (ADR-0026)', () => {
    const offenders = SERVICES.flatMap((service) =>
      typeScriptFiles(join(SRC, service))
        .filter((file) => /from\s+['"]@opentelemetry\//.test(readFileSync(file, 'utf8')))
        .map((file) => relative(SRC, file)),
    );
    expect(offenders).toEqual([]);
  });

  it('recordDeliveryAttributes sets the event id, the event type, and the Svix message id on the active span', async () => {
    const exporter = new KeepingExporter();
    tracing = startTracing('partner-receiver', { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318' }, { exporter });
    const span = trace.getTracer('test').startSpan('POST /webhooks', { kind: SpanKind.SERVER });
    context.with(trace.setSpan(context.active(), span), () => {
      recordDeliveryAttributes({ id: 'evt-1', type: 'product.created' }, 'msg_1');
    });
    span.end();
    await tracing.shutdown();
    tracing = undefined;
    const [finished] = exporter.getFinishedSpans();
    expect(finished?.attributes).toMatchObject({
      'event.id': 'evt-1',
      'event.type': 'product.created',
      'svix.message.id': 'msg_1',
    });
  });

  it('recordDeliveryAttributes does nothing when no span is active', () => {
    expect(() => recordDeliveryAttributes({ id: 'evt-2', type: 'order.created' }, 'msg_2')).not.toThrow();
  });
});
