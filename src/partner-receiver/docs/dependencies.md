# partner-receiver: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `svix` 2.11.2 | The `Webhook` class verifies the signature and timestamp of each delivery (ADR-0022) |
| `fastify` 5.12.8 | Serves the routes |

The receiver holds no credential in the repo. It reads the signing secret, the auth value, and the read token from the environment.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `api-events` | The receiver imports it | `validateEvent` for the schema check, and `EVENT_TYPES` for the list filter |
| `tracing` | The receiver imports it | `startTracing`, `tracingPlugin`, and `recordDeliveryAttributes`. No receiver file imports an OpenTelemetry package (ADR-0026) |
| `partner-bff` | It calls the receiver | `GET /v1/events` and `GET /v1/events/{id}` with the read token |
| `partner-portal` | No call | The portal registers the endpoint and serves its signing secret. The partner copies that secret into `RECEIVER_SIGNING_SECRET` |

## External services

| Service | Use |
|---------|-----|
| Svix server v1.105.0 | Calls `POST /webhooks` with each signed delivery and the endpoint auth header |
| ADOT collector | With `OTEL_EXPORTER_OTLP_ENDPOINT` set, the receiver sends its spans there over OTLP/HTTP (ADR-0028) |

Svix must reach the receiver and must allow delivery to its address. CI runs Svix on the host network with a loopback allowlist (ADR-0019). On the Mac, Svix in a Compose container reaches the receiver through `host.docker.internal`.
