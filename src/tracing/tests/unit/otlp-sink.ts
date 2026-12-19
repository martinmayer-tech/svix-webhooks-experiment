// A small OTLP/HTTP server for the unit tests. It takes the JSON body the OTLP/HTTP exporter
// sends to POST /v1/traces, keeps each raw body, and lists the spans it holds.

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** One OTLP JSON attribute, as `{ key, value: { stringValue | intValue | ... } }`. */
interface OtlpAttribute {
  key: string;
  value: Record<string, unknown>;
}

interface OtlpSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: number;
  attributes?: OtlpAttribute[];
  status?: { code?: number };
}

interface OtlpBody {
  resourceSpans?: {
    resource?: { attributes?: OtlpAttribute[] };
    scopeSpans?: { spans?: OtlpSpan[] }[];
  }[];
}

/** A span as the sink lists it, with its attributes and resource attributes as plain maps. */
export interface SinkSpan {
  traceId: string;
  spanId: string;
  parentSpanId: string | undefined;
  name: string;
  /** The OTLP kind number. 2 is a server span. */
  kind: number;
  /** The OTLP status code. 2 is an error. */
  statusCode: number;
  attributes: Record<string, unknown>;
  resource: Record<string, unknown>;
}

export interface OtlpSink {
  /** The base URL to put in OTEL_EXPORTER_OTLP_ENDPOINT. */
  url: string;
  /** Every request the sink got, whatever its path. */
  requestCount(): number;
  /** Every raw body the sink got, so a test can scan the text for a secret. */
  rawBodies(): string[];
  spans(): SinkSpan[];
  close(): Promise<void>;
}

export const SERVER_SPAN_KIND = 2;
export const CLIENT_SPAN_KIND = 3;
export const ERROR_STATUS_CODE = 2;

function attributeValue(value: Record<string, unknown>): unknown {
  if ('stringValue' in value) return value.stringValue;
  if ('intValue' in value) return Number(value.intValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('boolValue' in value) return value.boolValue;
  return value;
}

function attributeMap(attributes: OtlpAttribute[] | undefined): Record<string, unknown> {
  return Object.fromEntries((attributes ?? []).map((attribute) => [attribute.key, attributeValue(attribute.value)]));
}

function spansOf(body: OtlpBody): SinkSpan[] {
  return (body.resourceSpans ?? []).flatMap((resourceSpan) => {
    const resource = attributeMap(resourceSpan.resource?.attributes);
    return (resourceSpan.scopeSpans ?? []).flatMap((scopeSpan) =>
      (scopeSpan.spans ?? []).map((span) => ({
        traceId: span.traceId,
        spanId: span.spanId,
        parentSpanId: span.parentSpanId === '' ? undefined : span.parentSpanId,
        name: span.name,
        kind: span.kind,
        statusCode: span.status?.code ?? 0,
        attributes: attributeMap(span.attributes),
        resource,
      })),
    );
  });
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port));
  });
}

function close(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });
}

/** Starts the sink on a free port of 127.0.0.1. */
export async function startOtlpSink(): Promise<OtlpSink> {
  const bodies: string[] = [];
  let requests = 0;
  const server = createServer((request, response) => {
    requests += 1;
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      bodies.push(Buffer.concat(chunks).toString('utf8'));
      response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    });
  });
  const port = await listen(server);
  return {
    url: `http://127.0.0.1:${port}`,
    requestCount: () => requests,
    rawBodies: () => [...bodies],
    spans: () => bodies.flatMap((body) => spansOf(JSON.parse(body) as OtlpBody)),
    close: () => close(server),
  };
}

/** Returns a URL on a port that was free a moment ago and now has no listener. */
export async function closedPortUrl(): Promise<string> {
  const server = createServer();
  const port = await listen(server);
  await close(server);
  return `http://127.0.0.1:${port}`;
}
