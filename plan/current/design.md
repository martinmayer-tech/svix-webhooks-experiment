# Design - 0000024-adot-cloudwatch-tracing

## Feature
- Problem: an operator of the webhook proof can't follow an API change across services. No service emits a trace, and the north star asks for ADOT to CloudWatch with traces from six services.
- Adoption mode: standard-iterative. Signal: seven components in `src/` beside eight archives.
- Feature ID: 0000024-adot-cloudwatch-tracing
- Version: 0.8.0, a minor bump from 0.7.0. `tracing` starts at 0.8.0, and each changed service moves to 0.8.0. The `max-component-version` policy then derives 0.8.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I set one OTLP endpoint, so that each service sends spans under its own name.
  - US-002: As an operator, I follow one trace from a `core-api` request to the dispatcher's Svix call, so that I see each event's delays.
  - US-003: As an operator, I see spans from the portal, the receiver, the BFF, and the site, so that every service shows in CloudWatch.
  - US-004: As an operator, I find a request's log lines by its trace id, so that logs and traces join up.
  - US-005: As an operator, I rely on a system test through a real ADOT collector, so that the export path is proven in CI.
  - US-006: As an operator, I run the CloudWatch check from the Mac guide, so that the AWS export gets checked.
- Acceptance criteria confirmed: 7 (AC-1 to AC-7 in `feature-brief.md`)
- Constraints: the agent never uses the session's AWS variables. Each service runs as today when the operator sets no OTLP endpoint.
- Integrations: OTLP/HTTP to the collector, the `PutEvents` `TraceHeader`, the SQS `AWSTraceHeader` attribute, and the collector `awsxray` exporter.

## Architecture Layer
- Latency target: with tracing on, p95 of 200 `GET /api/v1/products/{id}` calls stays under 100 ms, as NFR-001 sets today.
- Export delay target: spans reach the sink at p95 under 5 s after the request ends, over 20 product creates.
- Availability target: not constrained. A collector outage never fails a request.
- Scalability target: one batch export per 500 ms per process, at most 512 spans a batch.
- Security:
  - Auth: none on the OTLP path. The collector binds to `127.0.0.1` in tests and in the Mac guide.
  - Span attributes come from an allowlist: method, route template, status code, event type, event id, Svix message id, and service name. No header, query string, body, token, or secret reaches a span.
  - Log lines gain `trace_id` and `span_id` only.
  - The collector reads AWS credentials from the Mac's own profile in the Mac guide. The repo, CI, and the agent hold none.
  - Data class: trace data is internal. It holds ids and timings, and no customer data.
- Data privacy: event ids are random UUIDs. No name or email reaches a span.
- Observability: this row adds it.
- Cost boundary: CloudWatch trace ingest on the Mac check only, a few hundred spans per run.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. New runtime libraries in `tracing`:
  - `@opentelemetry/api` 1.10.0, `@opentelemetry/sdk-trace` 3.2.0, `@opentelemetry/core` 3.2.0, `@opentelemetry/resources` 3.2.0, `@opentelemetry/context-async-hooks` 3.2.0, `@opentelemetry/semantic-conventions` 1.45.0.
  - `@opentelemetry/exporter-trace-otlp-http` 0.303.0, `@opentelemetry/instrumentation` 0.303.0, and `@opentelemetry/instrumentation-undici` 0.37.0.
  - `@opentelemetry/propagator-aws-xray` 3.0.0 and `@opentelemetry/id-generator-aws-xray` 3.0.1.
  - ADOT Collector v0.51.0 from Docker Hub `amazon/aws-otel-collector:v0.51.0`. No database, ORM, or IaC. Build target: local.
- Components:
  - `tracing` at `src/tracing/`: a library. `startTracing(serviceName)` starts the SDK when `OTEL_EXPORTER_OTLP_ENDPOINT` holds a URL. A Fastify plugin makes one server span per request and binds `trace_id` and `span_id` to the request logger. Helpers read and write the X-Ray header. The package also holds the collector configs.
  - `core-api`: starts tracing as `core-api`. Each outbox event gets a producer span, and its X-Ray header rides on the `PutEvents` entry as `TraceHeader`.
  - `webhook-dispatcher`: starts tracing as `webhook-dispatcher`. It asks SQS for `AWSTraceHeader` and starts a consumer span under it. The Svix call becomes a child client span through the undici instrumentation.
  - `partner-portal`, `partner-receiver`, `partner-bff`, `partner-site`: each starts tracing under its own name and registers the plugin. The receiver span adds `event.id` and `svix.message.id`.
  - The test fakes in `core-api` and `webhook-dispatcher` copy `TraceHeader` to the SQS `AWSTraceHeader` attribute, as AWS does.
  - `api-events`: no change.
- Dependency order: `tracing` first, then the six services. The system test runs last.
- Data ownership: no new data. Each process owns its spans until export.
- Tracing settings:

| Variable | Values | Default |
|----------|--------|---------|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | an `http` or `https` URL. Unset means tracing off | unset |
| `OTEL_SDK_DISABLED` | `true` turns tracing off even with an endpoint | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | batch delay in ms | `500` |

- A bad endpoint stops the start with exit code 1 and names the variable.
- Propagation: W3C `traceparent` on HTTP, plus the X-Ray header on `PutEvents` and SQS. Svix sends no caller trace header, so the receiver joins the flow by `event.id`.
- Shutdown: each service flushes the exporter on `SIGTERM` and `SIGINT` within 2 s.
- Collector configs in `src/tracing/collector/`:
  - `cloudwatch.yaml`: `otlp` receiver on `0.0.0.0:4318` in the container, published on the Mac's `127.0.0.1:4318` only, `batch`, and the `awsxray` exporter with the region from `AWS_REGION`.
  - `test.yaml`: the same receiver and `batch`, and an `otlp_http` exporter with JSON and no compression to `${env:TRACE_SINK_URL}`.
- Tests:
  - Vitest for settings, the plugin, the header helpers, the outbox `TraceHeader`, the SQS attribute read, and the log binding.
  - A system test in `src/tracing/tests/system/` uses the Playwright runner. It starts the collector container, a sink, and all six services with the existing fakes and the real Svix server. It drives a product create, a Svix delivery, and a BFF read.
- CI: the system job pulls the collector image and runs it on the host network, as ADR-0019 does for Svix.

## Component Paths
- src/tracing/
- src/core-api/
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/partner-site/
- src/README.md
- docs/
- .github/workflows/
- product.yml
- package-lock.json

## Scope
- In:
  - The `tracing` package and its collector configs.
  - Tracing in six services, with trace ids in request logs.
  - Trace context through `PutEvents` and SQS, and the fakes that carry it.
  - The system test, the CI change, and the Mac guide section.
- Out: metrics and log export, trace context through Svix, browser spans, and tracing inside the Svix server.
- Deferred: nothing deferred.

## Assumptions
- EventBridge copies a `PutEvents` `TraceHeader` to the SQS `AWSTraceHeader` attribute. Impact if wrong: the dispatcher starts a new trace, and `event.id` still joins them.
- The `awsxray` exporter accepts X-Ray ids from the id generator. Impact if wrong: CloudWatch drops the spans, and the Mac check shows it.
- Docker Hub serves the collector image to CI. Impact if wrong: CI pulls from ECR Public instead.

## Risks
- The collector container adds CI time and a pull limit. Likelihood medium, impact low. One pinned image, pulled once per job.
- A span leaks a token or payload. Likelihood low, impact high. The plugin records an attribute allowlist only, and the system test scans every span.
- The test fakes pass where AWS drops the trace header. Likelihood low, impact medium. The Mac check reads one trace across both services in CloudWatch.
- Tracing slows `core-api`. Likelihood low, impact medium. The system test runs the NFR-001 read check with tracing on.
- The OpenTelemetry packages move fast, and versions drift apart. Likelihood medium, impact low. Exact pins, all from one release line.

## Dependencies
- Upstream: rows 1 to 7 and their services. The fakes from ADR-0011 and ADR-0013. The Svix server from ADR-0015.
- Downstream: row 10 checks traces in the end-to-end proof. The test rounds read spans to find slow paths.
- Approved dependencies: the OpenTelemetry packages above, in `tracing` only. Each service adds `@svix-webhooks-experiment/tracing` 0.8.0.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-801 - tracing-package | ravintio-implement | SDK start, settings, plugin, and header helpers need unit tests |
| REQ-802 - event-trace | ravintio-implement | Trace context through the outbox, the fakes, and the SQS consumer |
| REQ-803 - partner-services | ravintio-implement | Four services wire tracing and the receiver adds event attributes |
| REQ-804 - log-correlation | ravintio-implement | Request log lines carry trace and span ids |
| REQ-805 - system-trace-flow | ravintio-implement | A real collector, a sink, and six services in one system test, plus CI |
| REQ-806 - mac-cloudwatch-check | ravintio-implement | A doc update with a guide test |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 19 DEC 2026 @ 12:16 PM UTC
