// REGRESSION-CANDIDATE: covers the publish span and the PutEvents TraceHeader, tagged for human review
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import type { ApiEvent } from '@svix-webhooks-experiment/api-events';
import { startTracing, type Tracing, type TracingOptions } from '@svix-webhooks-experiment/tracing';
import { buildApp } from '../../src/app.js';
import type { PutEventsClient, PutEventsEntry, PutEventsResult } from '../../src/events/client.js';
import { createOutbox, type EventLog } from '../../src/events/outbox.js';
import { createFakeEventBridge, type RecordedEntry } from '../system/fake-eventbridge.js';

type SpanExporter = NonNullable<TracingOptions['exporter']>;
type FinishedSpan = Parameters<SpanExporter['export']>[0][number];

const ENDPOINT = 'http://127.0.0.1:4318';
const BUS_NAME = 'core-api-test-bus';
const XRAY_HEADER = /^Root=1-[0-9a-f]{8}-[0-9a-f]{24};Parent=[0-9a-f]{16};Sampled=1$/;
// The OpenTelemetry SpanKind and SpanStatusCode values the SDK writes on a finished span.
const SERVER_KIND = 1;
const PRODUCER_KIND = 3;
const ERROR_STATUS = 2;

/** An exporter that keeps every span it receives. The tests read the spans from `spans`. */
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

/** A `PutEvents` client that records each call and answers through `respond`. */
function recordingClient(
  respond: (entries: PutEventsEntry[], call: number) => PutEventsResult = accepted,
): PutEventsClient & { calls: PutEventsEntry[][] } {
  const calls: PutEventsEntry[][] = [];
  return {
    calls,
    async putEvents(entries) {
      calls.push(entries.map((entry) => ({ ...entry })));
      return respond(entries, calls.length - 1);
    },
  };
}

function accepted(entries: PutEventsEntry[]): PutEventsResult {
  return { FailedEntryCount: 0, Entries: entries.map(() => ({ EventId: randomUUID() })) };
}

function rejected(entries: PutEventsEntry[]): PutEventsResult {
  return { FailedEntryCount: entries.length, Entries: entries.map(() => ({ ErrorCode: 'InternalFailure' })) };
}

const silentLog: EventLog = { info: () => undefined, error: () => undefined };

function deletedEvent(): ApiEvent {
  return { id: randomUUID(), type: 'product.deleted', occurredAt: new Date().toISOString(), data: { id: randomUUID() } };
}

async function waitFor(check: () => boolean, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** The X-Ray trace id for a 32-digit OpenTelemetry trace id. */
function xrayTraceId(traceId: string): string {
  return `1-${traceId.slice(0, 8)}-${traceId.slice(8)}`;
}

let tracing: Tracing | undefined;
let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
  await tracing?.shutdown();
  tracing = undefined;
});

function startRecording(): SpanExporter & { spans: FinishedSpan[] } {
  const exporter = recordingExporter();
  tracing = startTracing('core-api', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT, OTEL_BSP_SCHEDULE_DELAY: '10' }, { exporter });
  return exporter;
}

describe('req-802-event-trace: AC-1 the publish span and the PutEvents TraceHeader', () => {
  const apiKey = randomUUID();
  const headers = { 'x-api-key': apiKey };

  it('req-802-event-trace: AC-1 the entry carries the X-Ray header of a publish span under the request span', async () => {
    const exporter = startRecording();
    const client = recordingClient();
    const outbox = createOutbox({ client, busName: BUS_NAME, log: silentLog });
    app = await buildApp({ apiKeys: [apiKey], events: outbox });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    expect(response.statusCode).toBe(201);
    await outbox.flush();
    await waitFor(() => exporter.spans.some((span) => span.name === 'publish product.created'), 2000);
    await waitFor(() => exporter.spans.some((span) => span.kind === SERVER_KIND), 2000);

    const [entry] = client.calls.flat();
    expect(entry?.TraceHeader).toMatch(XRAY_HEADER);
    const server = exporter.spans.find((span) => span.kind === SERVER_KIND)!;
    const publish = exporter.spans.find((span) => span.name === 'publish product.created')!;
    const event = JSON.parse(entry!.Detail) as ApiEvent;

    expect(entry?.TraceHeader).toBe(
      `Root=${xrayTraceId(server.spanContext().traceId)};Parent=${publish.spanContext().spanId};Sampled=1`,
    );
    expect(publish.kind).toBe(PRODUCER_KIND);
    expect(publish.spanContext().traceId).toBe(server.spanContext().traceId);
    expect(publish.parentSpanContext?.spanId).toBe(server.spanContext().spanId);
    expect(publish.attributes).toEqual({ 'event.type': 'product.created', 'event.id': event.id });
  });

  it('req-802-event-trace: AC-1 a retried entry keeps the same TraceHeader', async () => {
    startRecording();
    const client = recordingClient((entries, call) => (call === 0 ? rejected(entries) : accepted(entries)));
    const outbox = createOutbox({ client, busName: BUS_NAME, log: silentLog, sleep: async () => undefined });

    outbox.enqueue(deletedEvent());
    await outbox.flush();

    expect(client.calls).toHaveLength(2);
    expect(client.calls[0]?.[0]?.TraceHeader).toMatch(XRAY_HEADER);
    expect(client.calls[1]?.[0]?.TraceHeader).toBe(client.calls[0]?.[0]?.TraceHeader);
  });

  it('req-802-event-trace: AC-1 an entry dropped after its last try ends its publish span with status error', async () => {
    const exporter = startRecording();
    const client = recordingClient(rejected);
    const outbox = createOutbox({ client, busName: BUS_NAME, log: silentLog, maxTries: 2, sleep: async () => undefined });

    outbox.enqueue(deletedEvent());
    await outbox.flush();
    await waitFor(() => exporter.spans.some((span) => span.name === 'publish product.deleted'), 2000);

    const publish = exporter.spans.find((span) => span.name === 'publish product.deleted')!;
    expect(publish.status.code).toBe(ERROR_STATUS);
  });

  it('req-802-event-trace: AC-1 with tracing off the entry holds Source, DetailType, Detail, and EventBusName only', async () => {
    tracing = startTracing('core-api', {});
    const client = recordingClient();
    const outbox = createOutbox({ client, busName: BUS_NAME, log: silentLog });
    app = await buildApp({ apiKeys: [apiKey], events: outbox });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/products',
      headers,
      payload: { name: 'Trowel', price: { amount: 100, currency: 'GBP' } },
    });
    expect(response.statusCode).toBe(201);
    await outbox.flush();

    expect(tracing.enabled).toBe(false);
    expect(Object.keys(client.calls[0]?.[0] ?? {}).sort()).toEqual(['Detail', 'DetailType', 'EventBusName', 'Source']);
  });
});

describe('req-802-event-trace: AC-2 the core-api fake records the TraceHeader', () => {
  let fake: Server | undefined;

  afterEach(async () => {
    await new Promise<void>((resolve) => (fake ? fake.close(() => resolve()) : resolve()));
    fake = undefined;
  });

  async function startFake(): Promise<string> {
    fake = createFakeEventBridge();
    await new Promise<void>((resolve) => fake!.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
  }

  function putEvents(url: string, entries: object[]): Promise<Response> {
    return fetch(`${url}/`, {
      method: 'POST',
      headers: { 'x-amz-target': 'AWSEvents.PutEvents', 'content-type': 'application/x-amz-json-1.1' },
      body: JSON.stringify({ Entries: entries }),
    });
  }

  const entry = { Source: 'core-api', DetailType: 'product.deleted', Detail: '{}', EventBusName: BUS_NAME };
  const header = 'Root=1-6762f0a1-0123456789abcdef01234567;Parent=0123456789abcdef;Sampled=1';

  it('req-802-event-trace: AC-2 the fake lists the TraceHeader on its recorded entry, and none when absent', async () => {
    const url = await startFake();

    expect((await putEvents(url, [{ ...entry, TraceHeader: header }, entry])).status).toBe(200);
    const recorded = (await (await fetch(`${url}/_events`)).json()) as RecordedEntry[];

    expect(recorded[0]?.TraceHeader).toBe(header);
    expect(recorded[1]).not.toHaveProperty('TraceHeader');
  });

  it('req-802-event-trace: AC-2 the fake refuses a TraceHeader that is not a string', async () => {
    const url = await startFake();

    const response = await putEvents(url, [{ ...entry, TraceHeader: 42 }]);

    expect(response.status).toBe(400);
  });
});
