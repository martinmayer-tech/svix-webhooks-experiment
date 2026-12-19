// The REQ-805 trace sink. The collector's otlp_http exporter sends OTLP JSON with no compression to
// POST /v1/traces. The sink records each span with its resource `service.name` and its arrival time.
// GET /_spans lists them, DELETE /_spans clears them, and GET /_health answers 200.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

/** One OTLP JSON attribute, as `{ key, value: { stringValue | intValue | ... } }`. */
interface OtlpAttribute {
  key: string;
  value?: Record<string, unknown>;
}

interface OtlpSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind?: number;
  attributes?: OtlpAttribute[];
  events?: { name: string; attributes?: OtlpAttribute[] }[];
}

interface OtlpBody {
  resourceSpans?: {
    resource?: { attributes?: OtlpAttribute[] };
    scopeSpans?: { spans?: OtlpSpan[] }[];
  }[];
}

/** One recorded sink span, as GET /_spans lists it. */
export interface SinkSpan {
  traceId: string;
  spanId: string;
  parentSpanId: string | undefined;
  name: string;
  /** The OTLP kind number: 2 server, 3 client, 4 producer, 5 consumer. */
  kind: number;
  serviceName: string;
  attributes: Record<string, unknown>;
  /** The attributes of each span event, in order. */
  events: { name: string; attributes: Record<string, unknown> }[];
  resource: Record<string, unknown>;
  /** Epoch ms at which the sink took the export request that held the span. */
  arrivedAt: number;
}

export const SPAN_KIND = { server: 2, client: 3, producer: 4, consumer: 5 } as const;

const MAX_BODY_BYTES = 16 * 1024 * 1024;

function attributeValue(value: Record<string, unknown> | undefined): unknown {
  if (value === undefined) return undefined;
  if ('stringValue' in value) return value['stringValue'];
  if ('intValue' in value) return Number(value['intValue']);
  if ('doubleValue' in value) return value['doubleValue'];
  if ('boolValue' in value) return value['boolValue'];
  return value;
}

function attributeMap(attributes: OtlpAttribute[] | undefined): Record<string, unknown> {
  return Object.fromEntries((attributes ?? []).map((attribute) => [attribute.key, attributeValue(attribute.value)]));
}

function spansOf(body: OtlpBody, arrivedAt: number): SinkSpan[] {
  return (body.resourceSpans ?? []).flatMap((resourceSpan) => {
    const resource = attributeMap(resourceSpan.resource?.attributes);
    const serviceName = String(resource['service.name'] ?? '');
    return (resourceSpan.scopeSpans ?? []).flatMap((scopeSpan) =>
      (scopeSpan.spans ?? []).map((span) => ({
        traceId: span.traceId,
        spanId: span.spanId,
        parentSpanId: span.parentSpanId ? span.parentSpanId : undefined,
        name: span.name,
        kind: span.kind ?? 0,
        serviceName,
        attributes: attributeMap(span.attributes),
        events: (span.events ?? []).map((event) => ({ name: event.name, attributes: attributeMap(event.attributes) })),
        resource,
        arrivedAt,
      })),
    );
  });
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new Error('The export body is over 16 MiB.');
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export interface TraceSink {
  url: string;
  close(): Promise<void>;
}

/** Starts the sink on 127.0.0.1 at `port`. */
export function startTraceSink(port: number): Promise<TraceSink> {
  let spans: SinkSpan[] = [];
  const route = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const key = `${request.method} ${new URL(request.url ?? '/', 'http://sink').pathname}`;
    switch (key) {
      case 'POST /v1/traces': {
        const arrivedAt = Date.now();
        if (!request.headers['content-type']?.startsWith('application/json')) {
          send(response, 415, { message: 'The sink takes OTLP JSON only.' });
          return;
        }
        spans.push(...spansOf(JSON.parse(await readBody(request)) as OtlpBody, arrivedAt));
        send(response, 200, {});
        return;
      }
      case 'GET /_spans':
        send(response, 200, { spans });
        return;
      case 'DELETE /_spans':
        spans = [];
        send(response, 200, {});
        return;
      case 'GET /_health':
        send(response, 200, { status: 'ok' });
        return;
      default:
        send(response, 404, { message: `No route for ${key}.` });
    }
  };
  const server: Server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      send(response, 400, { message: error instanceof Error ? error.message : String(error) });
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      }),
    );
  });
}
