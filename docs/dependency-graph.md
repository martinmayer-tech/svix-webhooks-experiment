# Dependency Graph

> This doc shows which component calls which. Each component's `docs/dependencies.md` holds the detail.

## Graph

```mermaid
flowchart LR
    P[Partner client] --> C[core-api]
    C --> A[api-events]
    C --> E[Amazon EventBridge]
    E --> Q[Amazon SQS]
    D[webhook-dispatcher] --> Q
    D --> A
    D --> S[Svix server]
    O[Operator or partner] --> W[partner-portal]
    W --> A
    W --> S
    S --> R[partner-receiver]
    R --> A
    B[partner-bff] --> R
    B --> A
    Site[partner-site] --> A
    Br[Partner browser] --> Site
    Br --> B
    C & D & W & R & B & Site --> T[tracing]
    T --> K[ADOT collector]
    K --> X[AWS X-Ray, shown in CloudWatch]
    H -.->|alarms by email| N[Amazon SNS]
    E2E[end-to-end, test only] -.-> C
    E2E -.-> W
    E2E -.-> B
    E2E -.-> Site
    E2E -.-> A
    E2E -.-> D
    E2E -.-> S
    E2E -.-> I[service-images, build only]
    H[aws-hosting, templates and tests] -.-> I
    I -.-> C & D & W & R & B & Site
```

Dotted edges are test-only calls and the image build. No runtime component calls `end-to-end`, `service-images`, or `aws-hosting`.

## Edges

| From | To | Method | Contract |
|------|----|--------|----------|
| Partner client | core-api | REST | `src/core-api/openapi.yaml` |
| core-api | api-events | Import | The event schemas and types in `src/api-events/schemas/` |
| core-api | Amazon EventBridge | `PutEvents` over HTTPS | Source `core-api`, one detail type for each event type |
| Amazon EventBridge | Amazon SQS | Rule with source `core-api` | The rule targets the dispatch queue, which has a dead-letter queue |
| webhook-dispatcher | Amazon SQS | `ReceiveMessage` and `DeleteMessage` over HTTPS | EventBridge events with source `core-api` |
| webhook-dispatcher | api-events | Import | `EVENT_TYPES`, `loadSchema`, and `validateEvent` |
| webhook-dispatcher | Svix server | Svix SDK over HTTP on loopback, else HTTPS | Event type upsert, application list, and message create. After a 409, endpoint, message, and attempt reads, and a resend |
| Operator or partner | partner-portal | REST and the portal page | `src/partner-portal/openapi.yaml` |
| partner-portal | api-events | Import | `EVENT_TYPES` |
| partner-portal | Svix server | Svix SDK over HTTP on loopback, else HTTPS | Application, endpoint, header, and secret calls |
| Svix server | partner-receiver | Signed delivery over HTTP or HTTPS with the endpoint auth header | `POST /webhooks` in `src/partner-receiver/openapi.yaml` |
| partner-receiver | api-events | Import | `EVENT_TYPES` and `validateEvent` |
| partner-bff | partner-receiver | REST with the read token | `GET /v1/events` and `GET /v1/events/{id}` in `src/partner-receiver/openapi.yaml` |
| partner-bff | api-events | Import | `EVENT_TYPES` |
| partner-site | api-events | Import | `EVENT_TYPES` |
| Partner browser | partner-site | HTTP on loopback, else HTTPS, for the page, the script, and the config | `src/partner-site/openapi.yaml` |
| Partner browser | partner-bff | REST that the site page sends from the site origin, with the sign-in token | `src/partner-bff/openapi.yaml` |
| core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site | tracing | Import | `startTracing`, `tracingPlugin`, and the span helpers in `src/tracing/src/index.ts` |
| tracing, inside each service | ADOT collector | OTLP JSON over HTTP, when `OTEL_EXPORTER_OTLP_ENDPOINT` holds a URL | `POST {endpoint}/v1/traces` |
| ADOT collector | AWS X-Ray | `awsxray` exporter, on the Mac and on AWS | `src/tracing/collector/cloudwatch.yaml`, and an adapted copy in `system.yaml` |
| core-api | Amazon EventBridge | `TraceHeader` on each `PutEvents` entry, with tracing on | The publish span's X-Ray header (ADR-0027) |
| end-to-end | core-api | REST, test only | `src/core-api/openapi.yaml` |
| end-to-end | partner-portal | REST and the portal page in Chromium, test only | `src/partner-portal/openapi.yaml` |
| end-to-end | partner-bff | REST to each of four BFFs, test only | `GET /v1/webhooks` in `src/partner-bff/openapi.yaml` |
| end-to-end | partner-site | The site page in Chromium, test only | `src/partner-site/openapi.yaml` |
| end-to-end | api-events | Import | `EVENT_TYPES` |
| end-to-end | webhook-dispatcher | Import of a test file | Fake AWS in `src/webhook-dispatcher/tests/system/fake-aws.ts` |
| end-to-end | service-images | Import of the image build, test only | `buildServices` and `buildImages` |
| aws-hosting | service-images, tracing, and the six services | Import, test only | The image build, each `src/settings.ts`, and the fake AWS of `webhook-dispatcher` |
| service-images | core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site, api-events | File read at build time | `src/server.ts`, `openapi.yaml`, `public/`, and the event schemas |
| end-to-end | Svix server | REST, test only | Application delete at the end of each spec file |
