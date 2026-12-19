# core-api: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `fastify` | HTTP server and routing |
| `ajv`, `ajv-formats` | Request validation. Query and path values are coerced to the contract types. Bodies are not. |
| `yaml` | Parses `openapi.yaml` |
| `@aws-sdk/client-eventbridge` 3.1187.0 | Sends `PutEvents` calls to the bus (ADR-0011) |

The app builds an SDK client only when `EVENTS_PUBLISHER` is `eventbridge`. It reads credentials from the SDK default chain. The repo holds none.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `api-events` | `core-api` imports it | The event types and `validateEvent`. `core-api` builds each event to match its schema (ADR-0009) |
| `tracing` | `core-api` imports it | `startTracing`, `tracingPlugin`, and `startPublishSpan`. No `core-api` file imports an OpenTelemetry package (ADR-0026) |

## External services

| Service | Use |
|---------|-----|
| Amazon EventBridge | `core-api` sends events to the bus named by `EVENT_BUS_NAME`. The tests and CI use a local fake. Only the manual check in `docs/mac-run-guide.md` reaches a real bus |
| ADOT collector | With `OTEL_EXPORTER_OTLP_ENDPOINT` set, `core-api` sends its spans there over OTLP/HTTP (ADR-0028) |
