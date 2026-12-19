# tracing: dependencies

## Runtime libraries

Each version is an exact pin (ADR-0026). Only this package depends on OpenTelemetry.

| Library | Use |
|---------|-----|
| `@opentelemetry/api` 1.10.0 | The trace, context, and propagation API |
| `@opentelemetry/sdk-trace` 3.2.0 | The tracer provider, the batch processor, and the in-memory exporter for tests |
| `@opentelemetry/core` 3.2.0 | The W3C propagator, the composite propagator, and the export result codes |
| `@opentelemetry/resources` 3.2.0 | The `service.name` resource |
| `@opentelemetry/context-async-hooks` 3.2.0 | The async hooks context manager |
| `@opentelemetry/semantic-conventions` 1.45.0 | The attribute names |
| `@opentelemetry/exporter-trace-otlp-http` 0.303.0 | The OTLP/HTTP exporter, which sends OTLP JSON |
| `@opentelemetry/instrumentation` 0.303.0 | Registers the undici instrumentation |
| `@opentelemetry/instrumentation-undici` 0.37.0 | Client spans and `traceparent` for `fetch` calls |
| `@opentelemetry/propagator-aws-xray` 3.0.0 | Reads and writes the X-Ray header (ADR-0027) |
| `@opentelemetry/id-generator-aws-xray` 3.0.1 | Trace ids that X-Ray accepts |

`fastify` 5.12.8 is a dev dependency for the plugin types and tests. The system test uses `@playwright/test` from the repo root.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `core-api` | It imports `tracing` | `startTracing`, `tracingPlugin`, and `startPublishSpan` |
| `webhook-dispatcher` | It imports `tracing` | `startTracing`, `tracingPlugin`, `startProcessSpan`, and `recordSvixMessageId` |
| `partner-portal` | It imports `tracing` | `startTracing` and `tracingPlugin` |
| `partner-receiver` | It imports `tracing` | `startTracing`, `tracingPlugin`, and `recordDeliveryAttributes` |
| `partner-bff` | It imports `tracing` | `startTracing` and `tracingPlugin` |
| `partner-site` | It imports `tracing` | `startTracing` and `tracingPlugin` |

Each service's unit tests import `@svix-webhooks-experiment/tracing/testing`. The system test starts all six services, and the fakes from `core-api` and `webhook-dispatcher`.

## External services

| Service | Use |
|---------|-----|
| ADOT Collector v0.51.0, `amazon/aws-otel-collector:v0.51.0` from Docker Hub, pinned by digest | Takes OTLP/HTTP on port 4318 (ADR-0028) |
| Svix server | The system test sends a real delivery through it (ADR-0015) |
| AWS X-Ray, shown in CloudWatch | The Mac guide only, with the Mac's own profile |
