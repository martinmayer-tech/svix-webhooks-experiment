// REGRESSION-CANDIDATE: covers the AWSTraceHeader read and the process span around the Svix call, tagged for human review
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { startTracing, type Tracing, type TracingOptions } from '@svix-webhooks-experiment/tracing';
import { createConsumer, type QueueApi, type QueueMessage } from '../../src/consumer.js';
import { createSender } from '../../src/sender.js';
import { createQueueApi } from '../../src/sqs-api.js';
import { createSvixApis } from '../../src/svix-api.js';
import type { Logger } from '../../src/types.js';
import { createFakeAws } from '../system/fake-aws.js';

type SpanExporter = NonNullable<TracingOptions['exporter']>;
type FinishedSpan = Parameters<SpanExporter['export']>[0][number];

const ENDPOINT = 'http://127.0.0.1:4318';
const TIMESTAMP = '2026-12-19T12:00:00.000Z';
const TRACE_ID = '5759e988bd862e3fe1be46a994272793';
const PARENT_SPAN_ID = '53995c3f42cd8ad8';
const TRACE_HEADER = `Root=1-5759e988-bd862e3fe1be46a994272793;Parent=${PARENT_SPAN_ID};Sampled=1`;
const EVENT_IDS = ['9c2f4e1a-6b3d-4f7e-8a2c-1d5e9f0b3a77', '0a8e3b6c-2d4f-4a1b-9e7c-5f3d2b1a0c99'] as const;
const SVIX_MESSAGE_ID = 'msg_2qGkTestMessage0001';
// The OpenTelemetry SpanKind and SpanStatusCode values the SDK writes on a finished span.
const CLIENT_KIND = 2;
const CONSUMER_KIND = 4;
const ERROR_STATUS = 2;
// Not credentials. The SDK needs a key pair to sign, and the fake ignores the signature.
const DUMMY_CREDENTIALS = { accessKeyId: 'test', secretAccessKey: 'test' };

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

const silentLogger: Logger = { info: () => undefined, error: () => undefined };

function productCreated(id: string) {
  return {
    id,
    type: 'product.created',
    occurredAt: TIMESTAMP,
    data: {
      id: '3f1c9a52-7b1e-4d2a-9c3b-5e6f7a8b9c0d',
      name: 'Trowel',
      price: { amount: 100, currency: 'GBP' },
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    },
  };
}

// An EventBridge event as SQS delivers it.
function eventBridgeBody(detail: { type: string }): string {
  return JSON.stringify({
    version: '0',
    id: '5b1e2d3c-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
    source: 'core-api',
    'detail-type': detail.type,
    time: TIMESTAMP,
    region: 'eu-west-2',
    account: '000000000000',
    resources: [],
    detail,
  });
}

function fakeQueue(messages: QueueMessage[]): QueueApi {
  let batch: QueueMessage[] | undefined = messages;
  return {
    async receive() {
      const next = batch ?? [];
      batch = undefined;
      return next;
    },
    async delete() {},
  };
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function close(server: Server | undefined): Promise<void> {
  return new Promise((resolve) => (server ? server.close(() => resolve()) : resolve()));
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

/** A local stand-in for the two Svix routes the sender calls. `createStatus` sets the message create reply. */
function svixStandIn(createStatus = 202): Server {
  return createServer((request: IncomingMessage, response: ServerResponse) => {
    request.resume();
    request.on('end', () => {
      const path = new URL(request.url ?? '/', 'http://svix').pathname;
      if (request.method === 'GET' && path === '/api/v1/app') {
        const app = { id: 'app_1', name: 'Partner', createdAt: TIMESTAMP, updatedAt: TIMESTAMP, metadata: {} };
        json(response, 200, { data: [app], iterator: null, prevIterator: null, done: true });
        return;
      }
      if (request.method === 'POST' && path === '/api/v1/app/app_1/msg') {
        if (createStatus >= 300) {
          json(response, createStatus, { code: 'server_error', detail: 'failed on request' });
          return;
        }
        json(response, createStatus, { id: SVIX_MESSAGE_ID, eventType: 'product.created', payload: {}, timestamp: TIMESTAMP });
        return;
      }
      json(response, 404, { code: 'not_found', detail: 'no route' });
    });
  });
}

async function waitFor(check: () => boolean, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

let tracing: Tracing | undefined;
let server: Server | undefined;

afterEach(async () => {
  await close(server);
  server = undefined;
  await tracing?.shutdown();
  tracing = undefined;
});

describe('req-802-event-trace: AC-2 the dispatcher fake carries the TraceHeader to AWSTraceHeader', () => {
  const entry = { Source: 'core-api', DetailType: 'product.created', EventBusName: 'bus' };

  async function call(url: string, target: string, body: object): Promise<Record<string, unknown>> {
    const contentType = target === 'AWSEvents.PutEvents' ? 'application/x-amz-json-1.1' : 'application/x-amz-json-1.0';
    const response = await fetch(`${url}/`, {
      method: 'POST',
      headers: { 'x-amz-target': target, 'content-type': contentType },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(200);
    return (await response.json()) as Record<string, unknown>;
  }

  it('req-802-event-trace: AC-2 a receive that asks for AWSTraceHeader gets the header, and one that asks for none gets no Attributes', async () => {
    server = createFakeAws();
    const url = await listen(server);
    const detail = JSON.stringify(productCreated(EVENT_IDS[0]));
    await call(url, 'AWSEvents.PutEvents', { Entries: [{ ...entry, Detail: detail, TraceHeader: TRACE_HEADER }] });
    await call(url, 'AWSEvents.PutEvents', { Entries: [{ ...entry, Detail: detail, TraceHeader: TRACE_HEADER }] });

    const asked = await call(url, 'AmazonSQS.ReceiveMessage', {
      QueueUrl: `${url}/000000000000/q`,
      MaxNumberOfMessages: 1,
      MessageSystemAttributeNames: ['AWSTraceHeader'],
    });
    const plain = await call(url, 'AmazonSQS.ReceiveMessage', { QueueUrl: `${url}/000000000000/q`, MaxNumberOfMessages: 1 });

    const [askedMessage] = asked['Messages'] as Array<Record<string, unknown>>;
    const [plainMessage] = plain['Messages'] as Array<Record<string, unknown>>;
    expect(askedMessage?.['Attributes']).toEqual({ AWSTraceHeader: TRACE_HEADER });
    expect(plainMessage).toBeDefined();
    expect(plainMessage).not.toHaveProperty('Attributes');
  });

  it('req-802-event-trace: AC-2 the queue API asks SQS for AWSTraceHeader and returns it as traceHeader', async () => {
    server = createFakeAws();
    const url = await listen(server);
    const detail = JSON.stringify(productCreated(EVENT_IDS[0]));
    await call(url, 'AWSEvents.PutEvents', { Entries: [{ ...entry, Detail: detail, TraceHeader: TRACE_HEADER }, { ...entry, Detail: detail }] });

    const queue = createQueueApi({
      queueUrl: `${url}/000000000000/q`,
      region: 'eu-west-2',
      endpoint: url,
      credentials: DUMMY_CREDENTIALS,
    });
    const messages = await queue.receive(10, 0);

    expect(messages).toHaveLength(2);
    expect(messages[0]?.traceHeader).toBe(TRACE_HEADER);
    expect(messages[1]).not.toHaveProperty('traceHeader');
  });
});

describe('req-802-event-trace: AC-3 the process span continues the trace into the Svix call', () => {
  function startRecording(): SpanExporter & { spans: FinishedSpan[] } {
    const exporter = recordingExporter();
    tracing = startTracing('webhook-dispatcher', { OTEL_EXPORTER_OTLP_ENDPOINT: ENDPOINT, OTEL_BSP_SCHEDULE_DELAY: '10' }, { exporter });
    return exporter;
  }

  it('req-802-event-trace: AC-3 the process span has trace T and parent P, and the Svix client span is its child', async () => {
    const exporter = startRecording();
    server = svixStandIn();
    const svix = createSvixApis(await listen(server), 'testsk_not_a_secret');
    const queue = fakeQueue([
      { messageId: 'm1', receiptHandle: 'r1', body: eventBridgeBody(productCreated(EVENT_IDS[0])), traceHeader: TRACE_HEADER },
      { messageId: 'm2', receiptHandle: 'r2', body: eventBridgeBody(productCreated(EVENT_IDS[1])), traceHeader: 'Root=garbage' },
    ]);
    const consumer = createConsumer({ queue, sender: createSender(svix.messages), logger: silentLogger, waitSeconds: 0 });

    const counts = await consumer.runOnce();
    const processOf = (eventId: string) =>
      exporter.spans.find((span) => span.name === 'process product.created' && span.attributes['event.id'] === eventId);
    await waitFor(() => processOf(EVENT_IDS[0]) !== undefined && processOf(EVENT_IDS[1]) !== undefined, 2000);
    await waitFor(() => exporter.spans.filter((span) => span.kind === CLIENT_KIND).length >= 3, 2000);

    expect(counts.sent).toBe(2);
    const first = processOf(EVENT_IDS[0])!;
    expect(first.kind).toBe(CONSUMER_KIND);
    expect(first.spanContext().traceId).toBe(TRACE_ID);
    expect(first.parentSpanContext?.spanId).toBe(PARENT_SPAN_ID);
    expect(first.attributes).toEqual({ 'event.type': 'product.created', 'event.id': EVENT_IDS[0] });
    expect(first.events.map((event) => event.attributes)).toEqual([{ 'svix.message.id': SVIX_MESSAGE_ID }]);

    const child = exporter.spans.find(
      (span) => span.kind === CLIENT_KIND && span.parentSpanContext?.spanId === first.spanContext().spanId,
    );
    expect(child?.spanContext().traceId).toBe(TRACE_ID);
    expect(child?.attributes['http.request.method']).toBe('POST');

    const second = processOf(EVENT_IDS[1])!;
    expect(second.spanContext().traceId).not.toBe(TRACE_ID);
    expect(second.parentSpanContext).toBeUndefined();
  });

  it('req-802-event-trace: AC-3 a failed outcome ends the process span with status error', async () => {
    const exporter = startRecording();
    server = svixStandIn(400);
    const svix = createSvixApis(await listen(server), 'testsk_not_a_secret');
    const queue = fakeQueue([
      { messageId: 'm1', receiptHandle: 'r1', body: eventBridgeBody(productCreated(EVENT_IDS[0])), traceHeader: TRACE_HEADER },
    ]);
    const consumer = createConsumer({ queue, sender: createSender(svix.messages), logger: silentLogger, waitSeconds: 0 });

    const counts = await consumer.runOnce();
    await waitFor(() => exporter.spans.some((span) => span.name === 'process product.created'), 2000);

    expect(counts.failed).toBe(1);
    const span = exporter.spans.find((candidate) => candidate.name === 'process product.created')!;
    expect(span.status.code).toBe(ERROR_STATUS);
  });
});
