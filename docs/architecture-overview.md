# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The system proves Svix for partner webhook callbacks on API events. It holds six services, two libraries, two hosting workspaces, and one test-only workspace. `core-api` serves partner CRUD for products, categories, customers, and orders. Each write also becomes an EventBridge event, defined in `api-events`. `webhook-dispatcher` reads those events from an SQS queue and routes them into Svix, with each customer or order event to its partner only. `partner-portal` creates those partner applications and their endpoints, each with an auth option. Each partner runs one `partner-receiver`, one `partner-bff`, and one `partner-site`. The receiver keeps each checked delivery, the BFF serves it, and the site page shows it.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| core-api | microservice | Serves the partner CRUD API and publishes one event per write | active |
| api-events | library | Defines the 11 event types as JSON Schemas, types, and a validator | active |
| webhook-dispatcher | microservice | Reads core-api events from an SQS queue and creates Svix messages | active |
| partner-portal | microservice | Onboards partners and manages their endpoints in Svix. Shows deliveries. Serves the portal page and a developer page | active |
| partner-receiver | microservice | Checks and keeps each Svix delivery for one partner endpoint, and serves the events with a read token | active |
| partner-bff | microservice | Reads one receiver and serves webhook views and a summary to a site | active |
| partner-site | microservice | Serves one partner's page, which shows the webhooks it reads from the BFF | active |
| tracing | library | Starts tracing in each service and holds the ADOT collector configs | active |
| end-to-end | test-suite | Proves the whole chain in one Playwright run | active |
| service-images | library | Builds one image per service | active |
| aws-hosting | library | Describes the system on AWS in three templates | active |

## Communication Patterns

```mermaid
flowchart LR
    P[Partner client] -->|REST, x-api-key| C[core-api]
    C -->|imports types and schemas| A[api-events]
    C -->|PutEvents, 10 per call, 256 KB| E[Amazon EventBridge bus]
    E -->|rule: source core-api| Q[(SQS dispatch queue)]
    Q -->|5 failed receives| DLQ[(Dead-letter queue)]
    Q -->|ReceiveMessage, long poll| D[webhook-dispatcher]
    D -->|imports schemas and validateEvent| A
    D -->|event types and messages| S[Svix server]
    W[partner-portal] -->|imports EVENT_TYPES| A
    W -->|applications, endpoints, headers| S
    S --> PG[(Svix PostgreSQL)]
    O[Operator or partner] -->|REST and the page| W
    S -->|signed delivery with auth header| R[partner-receiver]
    R -->|imports validateEvent| A
    B[partner-bff] -->|read token| R
    Site[partner-site] -->|imports EVENT_TYPES| A
    Br[Partner browser] -->|page, script, config| Site
    Br -->|one CORS origin, sign-in token| B
    C & D & W & R & B & Site -->|imports startTracing| T[tracing]
    T -->|OTLP JSON| K[ADOT collector]
    K -->|awsxray, Mac or AWS| X[AWS X-Ray and CloudWatch]
```

`core-api` puts each event in an outbox file and replies without waiting for the bus. A drainer sends batches to the bus, at least once. A consumer drops repeats by `Detail.id`. Events can arrive out of order, so each carries its write time (ADR-0035). The default publisher `none` discards each event.

An EventBridge rule sends each `core-api` event to an SQS queue. The dispatcher long-polls up to 10 messages and checks each one with `validateEvent`. At most 32 Svix calls are in flight (ADR-0049). It deletes a message only when Svix holds and handles it for each partner (ADR-0068). After 20 failed receives on AWS, or 5 in the local guides, a redrive policy moves a message to a dead-letter queue. At start, the dispatcher creates or updates the 11 event types in Svix. Each dispatcher and portal Svix call makes one try of at most 5 s (ADR-0038). Each SQS call has a limit too (ADR-0041).

An operator creates a partner through `partner-portal`, which makes one Svix application and returns a one-time token. The partner registers endpoints with that token. An endpoint with auth starts disabled until the portal writes its header. Svix sends the header with each delivery. The portal checks each host in DNS (ADR-0050) and undoes a half-done Svix change.

Each partner runs one receiver and one BFF (ADR-0020). The receiver checks the auth header, signature, `svix-timestamp` pattern, `svix-id` pattern, repeat `svix-id`, and schema, in that order (ADR-0022, ADR-0031, ADR-0037). It keeps at most `RECEIVER_MAX_EVENTS` events and drops the oldest first (ADR-0021). The BFF binds to loopback and holds the read token server-side (ADR-0023). It needs a sign-in token and an allowed `Host` (ADR-0046).

The site serves a static page and a plain script (ADR-0024). The script reads the BFF origin from `/config.json` and calls it across origins with the user's sign-in token. The BFF names the site origin in `BFF_ALLOWED_ORIGIN`. A page policy limits the page to the site and that BFF origin.

Each service starts `tracing` under its own name (ADR-0026). With `OTEL_EXPORTER_OTLP_ENDPOINT` set, it sends allowlisted spans to a collector. The X-Ray header rides on `PutEvents` and returns as the SQS `AWSTraceHeader` (ADR-0027). A caller from another host gets its own trace (ADR-0064). Svix carries no trace header, so `event.id` joins the delivery trace to the first.

Every service error uses the `core-api` envelope (ADR-0032). Unreadable raw HTTP gets 400 in it (ADR-0039). A stop answers open requests, then closes every socket (ADR-0041). Four services limit callers (ADR-0045), even behind a listed proxy (ADR-0060). Beyond loopback, each service needs TLS (ADR-0047).

The test-only `end-to-end` suite calls only public APIs (ADR-0029). It starts the chain as child processes and drives the pages in Chromium.

On AWS, an Application Load Balancer calls three kinds of task on AWS Fargate (ADR-0061). The hub task holds Svix, the dispatcher, and the portal. The API task holds `core-api`. Each partner has a task with its receiver, BFF, and site. [aws-guide.md](aws-guide.md) holds the deploy. CloudWatch alarms email the operator (ADR-0065), and [operations-guide.md](operations-guide.md) holds each repair. [capacity-guide.md](capacity-guide.md) states the load.

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| In-memory products store | core-api | none |
| In-memory categories store | core-api | none |
| In-memory customers store | core-api | none |
| In-memory orders store | core-api | none |
| Event outbox, in memory and in a local file | core-api | none |
| Svix event types and messages, in Svix PostgreSQL | Svix server | webhook-dispatcher, through the Svix API only |
| Partner applications, endpoints, and endpoint headers, in Svix PostgreSQL | partner-portal | webhook-dispatcher lists application ids only, through the Svix API |
| Waiting retries, in Valkey on AWS and in memory elsewhere | Svix server | none |
| SQS dispatch queue and dead-letter queue | Amazon SQS | webhook-dispatcher |
| Event archive of 14 days, on AWS | Amazon EventBridge | The operator, who replays it |
| In-memory received events | partner-receiver | partner-bff, through the read API only |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| fastify | npm | core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site |
| yaml | npm | core-api, partner-portal |
| ajv and ajv-formats | npm | core-api, api-events |
| @aws-sdk/client-eventbridge | npm | core-api |
| @aws-sdk/client-sqs | npm | webhook-dispatcher |
| svix | npm | webhook-dispatcher, partner-portal, partner-receiver |
| @opentelemetry packages, 11 exact pins | npm | tracing |
| Amazon EventBridge | AWS service | core-api |
| Amazon SQS | AWS service | webhook-dispatcher |
| Svix server and PostgreSQL | container | webhook-dispatcher, partner-portal, partner-receiver, end-to-end |
| ADOT Collector, pinned by ADR-0028 | container | tracing, for all six services |
| AWS X-Ray, shown in CloudWatch | AWS service | tracing, through the collector |

## Key Architectural Decisions

- ADR-0002: each service uses TypeScript on Node 22 with Fastify in one npm workspace.
- ADR-0003: `openapi.yaml` holds the `core-api` request schemas.
- ADR-0004: `core-api` data stays in memory.
- ADR-0005 and ADR-0054: an API key names an operator or one partner.
- ADR-0007: an order copies each product price and moves through a fixed status machine.
- ADR-0008: `core-api` refuses a missing reference and an orphaning delete.
- ADR-0009: `api-events` owns the 11 event schemas and the validator.
- ADR-0010, ADR-0011, and ADR-0048: `core-api` queues events in a file and delivers them at least once.
- ADR-0013, ADR-0068: the dispatcher reads an SQS queue and checks each Svix 409.
- ADR-0014 and ADR-0053: one Svix application per partner, and an owned event goes to its partner only.
- ADR-0015: the dispatcher uses the `svix` SDK against the pinned open-source Svix server on PostgreSQL 16.
- ADR-0017: `partner-portal` keeps only the SHA-256 hash of a partner token, in Svix metadata.
- ADR-0018: `partner-portal` maps each auth option to a Svix endpoint header.
- ADR-0055: `partner-portal` reads attempts from Svix.
- ADR-0066, ADR-0067: `partner-portal` serves a developer page and sample receivers.
- ADR-0019: CI runs Svix on the host network with a loopback allowlist.
- ADR-0020: each partner runs one `partner-receiver` and one `partner-bff` process.
- ADR-0021: `partner-receiver` keeps the received events in a capped memory store.
- ADR-0022: the receiver checks auth and signature first. A repeat gets 204, and a failed check gets one fixed 401.
- ADR-0024: the `partner-site` script calls `partner-bff` across origins.
- ADR-0026: the `tracing` library holds every OpenTelemetry pin and its own Fastify plugin.
- ADR-0027: traces cross EventBridge and SQS through the X-Ray header, and the receiver joins by `event.id`.
- ADR-0028: the ADOT collector runs from Docker Hub, and no CI job exports to AWS.
- ADR-0059: `service-images` builds one bundle and image per service.
- ADR-0061: CloudFormation templates run the system on AWS Fargate.
- ADR-0062: each task makes its own certificate.
- ADR-0063, ADR-0069: Svix keeps its queue in Valkey on AWS, and the bus keeps an archive.
- ADR-0064: a service trusts the trace of a local caller only.
- ADR-0065: alarms read AWS metrics and log lines.
