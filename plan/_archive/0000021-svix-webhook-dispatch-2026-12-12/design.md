# Design - 0000021-svix-webhook-dispatch

## Feature
- Problem: `core-api` events reach Amazon EventBridge but no partner, so no webhook follows a change.
- Adoption mode: standard-iterative. Signal: `src/core-api/` and `src/api-events/` hold source beside three archives.
- Feature ID: 0000021-svix-webhook-dispatch
- Version: 0.4.0, a minor bump from 0.3.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I see the 11 event types and their schemas in Svix, so that I can choose what to receive.
  - US-002: As the platform, I read each EventBridge event from an SQS queue, so that no event needs a public endpoint.
  - US-003: As a partner, I get one Svix message for each `core-api` change, so that my endpoints receive webhooks.
  - US-004: As a developer, I run the dispatcher with a local Svix server and no AWS access, so that CI proves the flow.
- Acceptance criteria confirmed: 8 (AC-1 to AC-8 in `feature-brief.md`)
- Constraints: EventBridge, not Kafka. PostgreSQL for Svix only. At most 10 messages per `ReceiveMessage` call.
- Integrations:
  - Amazon SQS through `@aws-sdk/client-sqs`.
  - Svix server through the `svix` SDK.

## Architecture Layer
- Latency target: p95 under 2 s from SQS enqueue to Svix message, over 50 events.
- Availability target: not constrained. The system is a local proof.
- Scalability target: not constrained. The system is a local proof.
- Security:
  - `SVIX_AUTH_TOKEN` comes from the environment only. No log line holds it.
  - AWS credentials come from the SDK default chain. The repo holds none.
  - System tests sign a Svix token from a secret made per run.
  - Customer events carry fake names and emails, class confidential.
- Data privacy: the customer data is fake. No regulated data. Logs hold event ids and types, never payloads.
- Observability: one log line per batch with counts received, sent, skipped, and failed. Roadmap row 7 adds tracing.
- Cost boundary: one `ReceiveMessage` long poll per 20 s when idle, and one Svix call per event per application.

## Engineering Layer
- Stack: no change from ADR-0002 and ADR-0006, plus:
  - `svix` 2.11.2.
  - `@aws-sdk/client-sqs` 3.1189.0.
  - Svix server v1.105.0 on PostgreSQL 16, in tests, CI, and on the Mac.
- Components:
  - `webhook-dispatcher` at `src/webhook-dispatcher/`: a new service. It upserts the event types, polls SQS, and sends each event to Svix.
  - `api-events`: supplies `EVENT_TYPES`, the schemas, and `validateEvent`. No change.
  - `core-api`: no change.
- Data ownership:
  - The dispatcher owns no data.
  - Svix server owns applications, event types, and messages in its PostgreSQL. The dispatcher writes them only through the Svix API.
  - SQS holds queued events. The dispatcher reads and deletes them.
- Flow:

| Step | Actor | Action |
|------|-------|--------|
| 1 | EventBridge rule | Matches `source: ["core-api"]` and sends the event to the SQS queue |
| 2 | Dispatcher | Long-polls up to 10 messages |
| 3 | Dispatcher | Parses the body as an EventBridge event and validates `detail` with `validateEvent` |
| 4 | Dispatcher | Lists every Svix application, then creates one message in each |
| 5 | Dispatcher | Deletes the SQS message when every send returns 2xx or 409 |

- Svix message:

| Field | Value |
|-------|-------|
| `eventType` | `detail.type` |
| `eventId` | `detail.id` |
| `payload` | `detail` |
| Idempotency key | `detail.id` |

- Tenancy: one Svix application per partner, with the partner id as `uid`. Roadmap row 5 creates them.
- Failure handling:
  - A Svix or network failure keeps the message. SQS returns it after the visibility timeout.
  - The Mac guide sets a redrive policy with `maxReceiveCount` 5 and a dead-letter queue.
  - A body that fails parsing or its schema gets an error log with its message id, then a delete.
  - Event type upsert retries with backoff, up to 5 tries. Then the start stops with exit code 1.
- Settings:

| Variable | Values | Default |
|----------|--------|---------|
| `SQS_QUEUE_URL` | a queue URL | required |
| `AWS_REGION` | an AWS region | required |
| `SQS_ENDPOINT` | a URL | unset. Tests point it at the fake |
| `SQS_WAIT_SECONDS` | 0 to 20 | `20` |
| `SVIX_SERVER_URL` | a URL | required |
| `SVIX_AUTH_TOKEN` | a Svix token | required |
| `PORT` | a port | `3100` |
| `HOST` | an address | `127.0.0.1` |

- Health: `GET /health` returns 200 with `{ "status": "ok" }`.
- Deployment:
  - One local Node process beside a Svix server and PostgreSQL.
  - CI runs PostgreSQL and Svix server as service containers.
  - The queue and the rule live in AWS, and only the Mac reaches them.
- API versioning: not applicable. The dispatcher serves only `/health`.

## Component Paths
- src/webhook-dispatcher/
- src/README.md
- docs/
- .github/workflows/
- product.yml
- package.json
- package-lock.json

## Scope
- In: the dispatcher with its settings and health route. A fake EventBridge and SQS. Svix in CI, and the Mac guide steps.
- Out: partner applications and endpoints, the receiver, the BFF and site, tracing, and infrastructure as code.
- Deferred: nothing deferred.

## Assumptions
- A local HTTP fake of the SQS JSON protocol is close enough for CI. Impact if wrong: the Mac check fails, and the fake needs the missing detail.
- Svix server v1.105.0 accepts the `svix` 2.11.2 calls. Impact if wrong: the system tests fail, and the agent pins a matching pair.
- Svix refuses a second message with the same `eventId` in one application. Impact if wrong: a repeat creates a second webhook, and the dispatcher needs its own record.

## Risks
- The SQS fake drifts from the real protocol. Likelihood medium, impact medium. The Mac check covers it.
- Svix server start in CI is slow or flaky. Likelihood medium, impact low. A pinned image and a health wait cover it.
- A payload or the Svix token reaches the logs. Likelihood low, impact medium. A unit test reads the log stream.
- Listing all applications per batch grows with partner count. Likelihood low, impact low. Accepted for a proof.

## Dependencies
- Upstream: the events from 0000020 and the schemas in `api-events`.
- Downstream: row 5 creates partner applications and endpoints. Row 6 receives the webhooks.
- Approved dependencies: `svix` 2.11.2, `@aws-sdk/client-sqs` 3.1189.0, and the `svix/svix-server:v1.105.0` and `postgres:16` images. ADRs record them.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-301 - event-type-registry | ravintio-implement | Upsert logic with unit tests and a Svix check |
| REQ-302 - sqs-consumer | ravintio-implement | Parse, validate, and delete rules need unit tests |
| REQ-303 - svix-sender | ravintio-implement | Fan-out and 409 handling need unit tests |
| REQ-304 - dispatcher-settings-and-health | ravintio-implement | Start-up settings and their errors |
| REQ-305 - system-dispatch-flow | ravintio-implement | A fake, a real Svix server, and Playwright tests |
| REQ-306 - mac-dispatch-check | ravintio-implement | A doc and a Compose file |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 12 Dec 2026 @ 03:09 AM UTC
