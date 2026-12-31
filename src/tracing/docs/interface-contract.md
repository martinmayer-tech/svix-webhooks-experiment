# tracing: interface contract

The library has no HTTP API. Its contract is its exports, its settings, and the OTLP/HTTP export. The package exports `./src/index.ts` as `.` and `./src/testing.ts` as `./testing`.

## Exports

| Export | Use |
|--------|-----|
| `startTracing(serviceName, env, options?)` | Starts tracing from the three settings in `env`, and returns `{ enabled, shutdown() }`. `options.exporter` replaces the OTLP/HTTP exporter in tests |
| `tracingPlugin` | A Fastify plugin that makes one server span per request, and binds `trace_id` and `span_id` to the request logger |
| `toXrayHeader(spanContext)` | Writes `Root=1-{8 hex}-{24 hex};Parent={16 hex};Sampled={0 or 1}`. Returns an empty string for an invalid span context |
| `fromXrayHeader(text)` | Reads an X-Ray header into a remote span context. Returns `undefined` for a missing or malformed header |
| `startPublishSpan(event)` | Starts the producer span `publish {event type}` under the active span. Its `xrayHeader` goes on the `PutEvents` entry as `TraceHeader` |
| `startProcessSpan(event, traceHeader)` | Starts the consumer span `process {event type}` under the SQS `AWSTraceHeader`. A missing or malformed header starts a new trace |
| `recordSvixMessageId(messageId)` | Adds a `svix message created` span event with `svix.message.id` to the active span |
| `recordDeliveryAttributes(event, svixMessageId)` | Sets `event.id`, `event.type`, and `svix.message.id` on the active span |
| `./testing` | `SpanKind`, `InMemorySpanExporter`, and the `ReadableSpan` type, for the services' unit tests |

`startPublishSpan` and `startProcessSpan` return an `EventSpan` with `xrayHeader`, `run(work)`, and `end(failed?)`. `run` makes the span active, so a `fetch` inside it makes a child client span. Only the first `end` call counts. With tracing off, each export does nothing and `xrayHeader` is empty.

`startTracing` throws an error that names the variable when a value is bad. It also throws when tracing is already on in the process.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An absolute `http` or `https` URL with no credentials, query, or fragment. Unset or empty means tracing off | unset |
| `OTEL_SDK_DISABLED` | `true` turns tracing off even with an endpoint. `false` leaves it on | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | The batch delay, 1 to 60000 ms | `500` |

The package checks these three variables and no other. It samples every request, so no sampler variable has an effect. The OTLP exporter also reads the standard `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_COMPRESSION`, `OTEL_EXPORTER_OTLP_CERTIFICATE`, `OTEL_EXPORTER_OTLP_CLIENT_KEY`, and `OTEL_EXPORTER_OTLP_CLIENT_CERTIFICATE`, and their `OTEL_EXPORTER_OTLP_TRACES_` forms. Leave them unset. The package never reads an `AWS_` variable. A bad value stops the service start with exit code 1, and the error never repeats the endpoint value.

## Spans

| Span | Kind | Name | Attributes |
|------|------|------|------------|
| Server span | server | `{method} {route template}`, or `{method}` for an unmatched route | `http.request.method`, `http.route`, `http.response.status_code` |
| Client span from `fetch` | client | `{method}` | `http.request.method`, `http.response.status_code`, `server.address`, `server.port` |
| Publish span | producer | `publish {event type}` | `event.type`, `event.id` |
| Process span | consumer | `process {event type}` | `event.type`, `event.id`. Each Svix message adds a `svix message created` event with `svix.message.id` |

A 5xx reply sets the server span status to error. Each span carries the resource attribute `service.name`.

## Attribute allowlist

The export filter keeps these keys only, on each span, span event, and link. It drops every other key before export. It also drops the status message of a span, which can hold error text.

- `service.name`
- `http.request.method`
- `http.route`
- `http.response.status_code`
- `server.address`
- `server.port`
- `event.type`
- `event.id`
- `svix.message.id`

No header, query string, body, token, or secret has a key here.

## Export

| Interface | Detail |
|-----------|--------|
| `POST {OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces` | OTLP JSON over HTTP, one batch per delay, at most 512 spans a batch |
| Export timeout | Each export and the shutdown flush give up after 1 s |
| Shutdown | `shutdown()` resolves within 2 s, even with the collector down |
| Failure | A run of failed exports logs one warning a minute that names the endpoint origin. The package drops the spans of a failed batch |

## Propagation

- HTTP hops carry W3C `traceparent`. The composite propagator also reads and writes the X-Ray header.
- A request continues the trace of its caller when it comes from a loopback address with no `X-Forwarded-For` and no `Forwarded` header (ADR-0064).
- Any other request starts a new trace. Its span holds a link to the trace that the caller named.
- No sampled flag of a caller hides a request.
- Trace ids come from the X-Ray id generator, so each one starts with its epoch seconds.
- `core-api` puts the publish span's X-Ray header on the `PutEvents` entry as `TraceHeader`. AWS copies it to the SQS `AWSTraceHeader` attribute (ADR-0027).

## Log fields

With tracing on, each request log line gains `trace_id` and `span_id`. With tracing off, the line keys match an app without the plugin.

## Collector configs

| File | Receiver | Exporter | Use |
|------|----------|----------|-----|
| `collector/test.yaml` | `otlp` HTTP on `127.0.0.1:4318` | `otlp_http` to `${env:TRACE_SINK_URL}`, JSON, no compression | CI and the system test, on the host network |
| `collector/cloudwatch.yaml` | `otlp` HTTP on `0.0.0.0:4318` in the container | `awsxray` with `region: ${env:AWS_REGION}` and `indexed_attributes: [event.id, svix.message.id]` | The Mac guide only, published on `127.0.0.1:4318` |

Both configs use the `batch` processor with a 200 ms timeout. Neither holds an AWS key. The `awsxray` exporter turns each indexed attribute into an annotation, such as `event_id`.

## Ports

| Port | Use |
|------|-----|
| 3700 to 3705 | `core-api`, the dispatcher, the portal, the receiver, the BFF, and the site in the system test |
| 4030 | Fake AWS in the system test |
| 4318 | The collector OTLP/HTTP receiver |
| 4319 | The test sink in the system test |

The test sink serves `GET /_spans`, `DELETE /_spans`, and `GET /_health` to the spec only.
