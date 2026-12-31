# partner-portal: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `svix` 2.11.2 | Calls the Svix API for applications, endpoints, headers, and secrets (ADR-0015) |
| `fastify` 5.12.8 | Serves the routes and the page |
| `yaml` 2.9.1 | Reads the contract that `GET /openapi.yaml` serves |

The portal holds no credential in the repo. It reads the Svix token and the operator token from the environment.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `api-events` | The portal imports it | `EVENT_TYPES`, for the event type filter and `GET /v1/event-types`. The schemas and `isOwnedEventType`, for the developer page and test events |
| `tracing` | The portal imports it | `startTracing` and `tracingPlugin`. No portal file imports an OpenTelemetry package (ADR-0026) |

`webhook-dispatcher` shares no code with the portal. It lists the partner application ids in Svix and sends each event to every one.

## External services

| Service | Use |
|---------|-----|
| Svix server v1.105.0 | Holds partner applications, endpoints, headers, and signing secrets. Tests, CI, and the Mac run it with `postgres:16` |
| ADOT collector | With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the portal sends its spans there over OTLP/HTTP (ADR-0028) |

The tests of the sample receivers start `node`, `python3`, `php`, and `java`. The GitHub runner image holds all four.

The Compose file at `src/webhook-dispatcher/deploy/compose.yaml` starts Svix and PostgreSQL. CI runs Svix on the host network (ADR-0019).
