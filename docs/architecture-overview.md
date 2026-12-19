# Architecture Overview

> This doc describes the system as it is. Its manifest in `docs/manifest/` fixes its scope.

## System Summary

The goal is to prove Svix as the way partners register webhook callbacks for API events. The system holds six services and two libraries. The first service, `core-api`, serves CRUD for products, categories, customers, and orders to partners. Each successful write also becomes an event on an Amazon EventBridge bus. The first library, `api-events`, defines those events. The second service, `webhook-dispatcher`, reads those events from an SQS queue and creates one Svix message per event in every partner application. The third service, `partner-portal`, creates those partner applications and the endpoints inside them, with an auth option for each endpoint. Each partner runs one `partner-receiver`, one `partner-bff`, and one `partner-site`. The receiver checks and keeps each Svix delivery. The BFF serves the kept events, and the site page shows them in a browser. The second library, `tracing`, sends spans from all six services.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| core-api | microservice | Serves the partner CRUD API from its OpenAPI contract, and publishes one event per write | active |
| api-events | library | Defines the 11 event types as JSON Schemas, types, and a validator | active |
| webhook-dispatcher | microservice | Reads core-api events from an SQS queue and creates Svix messages. Serves `GET /health` | active |
| partner-portal | microservice | Onboards partners and registers their endpoints in Svix, with None, Bearer, API key, or Basic auth. Serves a web page | active |
| partner-receiver | microservice | Checks the auth header, signature, repeat id, and schema of each Svix delivery. Keeps events in memory and serves them with a read token | active |
| partner-bff | microservice | Reads one receiver and serves webhook views and a summary to a site | active |
| partner-site | microservice | Serves one partner's page and script. The page reads the BFF from the browser and shows the webhooks | active |
| tracing | library | Starts tracing in each service and holds the ADOT collector configs | active |

## Communication Patterns

```mermaid
flowchart LR
    P[Partner client] -->|REST, x-api-key| C[core-api]
    C -->|imports types and schemas| A[api-events]
    C -->|PutEvents, 10 per call| E[Amazon EventBridge bus]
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
    Br -->|one CORS origin, no credentials| B
    C & D & W & R & B & Site -->|imports startTracing| T[tracing]
    T -->|OTLP JSON| K[ADOT collector]
    K -->|awsxray, Mac only| X[AWS X-Ray and CloudWatch]
```

`core-api` puts each event in an in-memory outbox and returns the response without waiting for the bus. A drainer sends batches to the bus and retries a failure. Delivery is at least once, so a consumer drops a repeat by `Detail.id`. With the default publisher `none`, `core-api` discards every event and calls no AWS service.

An EventBridge rule sends each `core-api` event to an SQS queue. The dispatcher long-polls up to 10 messages and checks each one with `validateEvent`. It lists every Svix application and creates one message per event in each, with at most 8 calls in flight. It deletes a body that fails the check at once. It deletes a valid event's message only after every send returns 2xx or 409. A failed send leaves the message for SQS to return. A redrive policy moves it to a dead-letter queue after 5 failed receives. At start, the dispatcher creates or updates the 11 event types in Svix.

An operator creates a partner through `partner-portal`, which makes one Svix application and returns a one-time token. The partner uses the token to register endpoints. For an endpoint with auth, the portal creates it disabled, writes the auth header, then enables it. Svix then sends the header with each delivery.

Each partner runs one receiver and one BFF (ADR-0020). The receiver checks the auth header, then the signature, then the repeat `svix-id`, then the schema (ADR-0022). It keeps at most `RECEIVER_MAX_EVENTS` events and drops the oldest first (ADR-0021). The BFF binds to loopback and holds the read token server-side (ADR-0023). Each BFF call makes at most one receiver call.

The site serves a static page and a plain script (ADR-0024). The script reads the BFF origin from `/config.json`, then calls the BFF from the browser across origins. It sends no credentials. The BFF names the site origin in `BFF_ALLOWED_ORIGIN`. A page policy lets the page call only the site and that BFF origin.

Each service starts `tracing` under its own name (ADR-0026). With `OTEL_EXPORTER_OTLP_ENDPOINT` set, it sends allowlisted spans to an ADOT collector. The X-Ray header rides on `PutEvents` and returns as the SQS `AWSTraceHeader` (ADR-0027). Svix carries no trace header, so a delivery starts a second trace. `event.id` joins the two. Only the Mac guide exports to AWS (ADR-0028).

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| In-memory products store | core-api | none |
| In-memory categories store | core-api | none |
| In-memory customers store | core-api | none |
| In-memory orders store | core-api | none |
| In-memory event outbox | core-api | none |
| Svix event types and messages, in Svix PostgreSQL | Svix server | webhook-dispatcher, through the Svix API only |
| Partner applications, endpoints, and endpoint headers, in Svix PostgreSQL | partner-portal | webhook-dispatcher lists application ids only, through the Svix API |
| SQS dispatch queue | Amazon SQS | webhook-dispatcher |
| In-memory received events | partner-receiver | partner-bff, through the read API only |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| fastify | npm | core-api, partner-portal, partner-receiver, partner-bff, partner-site |
| yaml | npm | core-api, partner-portal |
| ajv and ajv-formats | npm | core-api, api-events |
| @aws-sdk/client-eventbridge | npm | core-api |
| @aws-sdk/client-sqs | npm | webhook-dispatcher |
| svix | npm | webhook-dispatcher, partner-portal, partner-receiver |
| @opentelemetry packages, 11 exact pins | npm | tracing |
| Amazon EventBridge | AWS service | core-api |
| Amazon SQS | AWS service | webhook-dispatcher |
| Svix server and PostgreSQL | container | webhook-dispatcher, partner-portal, partner-receiver |
| ADOT Collector, pinned by ADR-0028 | container | tracing, for all six services |
| AWS X-Ray, shown in CloudWatch | AWS service | tracing, through the collector on the Mac only |

## Key Architectural Decisions

- ADR-0002: every service uses TypeScript on Node 22 with Fastify in one npm workspace.
- ADR-0003: `core-api` takes its request schemas from `openapi.yaml`.
- ADR-0004: `core-api` holds its data in memory, with no database.
- ADR-0005: partners call `core-api` with an API key.
- ADR-0007: an order copies each product price and moves through a fixed status machine.
- ADR-0008: `core-api` refuses a missing reference and a delete that orphans data.
- ADR-0009: the `api-events` library owns the 11 event schemas, their types, and the validator.
- ADR-0010: `core-api` queues events in memory and delivers them at least once.
- ADR-0011: `core-api` publishes through the AWS SDK EventBridge client behind a settings switch.
- ADR-0013: an EventBridge rule feeds an SQS queue with a dead-letter queue, and the dispatcher long-polls it.
- ADR-0014: one Svix application per partner, with fan-out to every application and `eventId` set to `Detail.id`.
- ADR-0015: the dispatcher uses the `svix` SDK against the pinned open-source Svix server on PostgreSQL 16.
- ADR-0017: `partner-portal` issues each partner a token and keeps only its SHA-256 hash in Svix application metadata.
- ADR-0018: `partner-portal` maps each endpoint auth option to a Svix endpoint header and keeps no secret in metadata.
- ADR-0019: CI runs Svix on the host network with a loopback allowlist, so tests can receive deliveries.
- ADR-0020: each partner runs one `partner-receiver` and one `partner-bff` process.
- ADR-0021: `partner-receiver` owns the received events in a capped memory store, and each list reply counts the whole store.
- ADR-0022: the receiver checks auth, signature, repeat id, then schema. A repeat gets 204, and a failed check gets one fixed 401.
- ADR-0023: `partner-bff` has no sign-in, binds to loopback, and allows one CORS origin.
- ADR-0024: `partner-site` serves a static page whose script calls `partner-bff` across origins under a page policy.
- ADR-0026: the `tracing` library holds every OpenTelemetry pin and its own Fastify plugin.
- ADR-0027: traces cross EventBridge and SQS through the X-Ray header, and the receiver joins by `event.id`.
- ADR-0028: the ADOT collector runs from Docker Hub, and only the Mac guide exports to AWS.
