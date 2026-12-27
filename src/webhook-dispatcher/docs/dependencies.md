# webhook-dispatcher: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `svix` 2.11.2 | Calls the Svix API for event types, applications, and messages (ADR-0015) |
| `@aws-sdk/client-sqs` 3.1189.0 | Sends `ReceiveMessage` and `DeleteMessage` calls (ADR-0013) |
| `fastify` 5.12.8 | Serves `GET /health` |

The dispatcher reads AWS credentials from the SDK default chain. The repo holds none.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `api-events` | The dispatcher imports it | `EVENT_TYPES`, `loadSchema`, and `validateEvent` |
| `tracing` | The dispatcher imports it | `startTracing`, `tracingPlugin`, `startProcessSpan`, and `recordSvixMessageId`. No dispatcher file imports an OpenTelemetry package (ADR-0026) |

`core-api` reaches the dispatcher only through EventBridge and the queue. The two components share no code.

## External services

| Service | Use |
|---------|-----|
| Amazon SQS | The dispatcher long-polls the dispatch queue. Only the Mac check in `docs/mac-run-guide.md` reaches a real queue |
| Svix server v1.105.0 | Holds applications, event types, and messages. Tests, CI, and the Mac run it with `postgres:16` |
| ADOT collector | With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the dispatcher sends its spans there over OTLP/HTTP (ADR-0028) |

The Compose file at `deploy/compose.yaml` starts Svix and PostgreSQL. `deploy/compose.trust.yaml` makes that Svix trust one more certificate (ADR-0047). The system tests use a local fake for SQS and EventBridge.
