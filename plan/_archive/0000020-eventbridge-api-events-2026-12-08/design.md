# Design - 0000020-eventbridge-api-events

## Feature
- Problem: `core-api` changes reach no event bus, so no webhook can follow them.
- Adoption mode: standard-iterative. Signal: `src/core-api/` holds source beside two archives.
- Feature ID: 0000020-eventbridge-api-events
- Version: 0.3.0, a minor bump from 0.2.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a webhook consumer, I read one JSON Schema per event type, so that I can parse each payload.
  - US-002: As the platform, I emit one event for each `core-api` write, so that no change goes unseen.
  - US-003: As the platform, I send each event to an EventBridge bus and retry a failure, so that a short outage loses no event.
  - US-004: As a developer, I run `core-api` with no AWS access, so that local work and CI need no cloud account.
- Acceptance criteria confirmed: 8 (AC-1 to AC-8 in `feature-brief.md`)
- Constraints: EventBridge, not Kafka. No database. At most 10 entries per `PutEvents` call.
- Integrations: Amazon EventBridge through `@aws-sdk/client-eventbridge`.

## Architecture Layer
- Latency target: p95 under 100 ms for a 3-line order create with the publisher on.
- Event delay target: p95 under 2 s from write to `PutEvents` at the fake, over 100 writes.
- Availability target: not constrained. The system is a local proof.
- Scalability target: not constrained. The system is a local proof.
- Security: the SDK default credential chain. The repo holds no AWS credential. Customer events carry fake names and emails, class confidential. Logs hold event ids and types, never event bodies.
- Data privacy: the customer data is fake. No regulated data.
- Observability: one log line per batch with the count sent and failed. Roadmap row 7 adds tracing.
- Cost boundary: one `PutEvents` call per batch of up to 10 events.

## Engineering Layer
- Stack: no change from ADR-0002 and ADR-0006, plus `@aws-sdk/client-eventbridge` 3.1187.0.
- Components:
  - `api-events` at `src/api-events/`: a library with 11 JSON Schemas, TypeScript types, `EVENT_TYPES`, and `validateEvent`.
  - `core-api`: emits one event per write into an outbox. A drainer publishes the outbox to EventBridge.
- Data ownership: `core-api` owns the in-memory outbox. `api-events` owns no data.
- Event envelope:

| Field | Value |
|-------|-------|
| `Source` | `core-api` |
| `DetailType` | the event type, such as `order.created` |
| `EventBusName` | `EVENT_BUS_NAME` |
| `Detail.id` | a UUID per event, for consumer idempotency |
| `Detail.type` | the event type |
| `Detail.occurredAt` | the write time |
| `Detail.data` | the type's own payload |

- Payloads: `*.created` and `*.updated` carry the full resource. `*.deleted` carries the `id`. `order.status-changed` carries the order, `previousStatus`, and `status`.
- Settings:

| Variable | Values | Default |
|----------|--------|---------|
| `EVENTS_PUBLISHER` | `none` or `eventbridge` | `none` |
| `EVENT_BUS_NAME` | a bus name | required with `eventbridge` |
| `AWS_REGION` | an AWS region | required with `eventbridge` |
| `EVENTBRIDGE_ENDPOINT` | a URL | unset. Tests point it at the local fake |

- Delivery: at least once. The drainer retries a failed call or entry up to 5 times, with backoff from 200 ms doubling. After the last try it logs the event id and type at error level and drops the event.
- Deployment: one local Node process. The bus lives in AWS and only the Mac reaches it.

## Component Paths
- src/api-events/
- src/core-api/
- docs/
- product.yml
- package.json
- package-lock.json

## Scope
- In: the `api-events` package, the outbox and publisher, the settings, a local fake for tests, and the Mac guide steps.
- Out: Svix, the dispatcher, rules and targets, the schema registry, a durable outbox, and tracing.
- Deferred: nothing deferred.

## Assumptions
- A local HTTP fake of the `PutEvents` JSON protocol is close enough for CI. Impact if wrong: the Mac check fails, and the fake needs the missing detail.
- The SDK accepts static dummy credentials with an `endpoint` override. Impact if wrong: tests set a custom credential provider in code.

## Risks
- A process exit loses queued events. Likelihood medium, impact medium. Accepted for a local proof, and the risk register names it.
- The fake drifts from the real protocol. Likelihood medium, impact medium. The Mac check against a real bus covers it.
- An event body lands in the logs with customer data. Likelihood low, impact medium. A unit test reads the log stream.

## Dependencies
- Upstream: the 11 writes from 0000019.
- Downstream: row 4 reads these events from EventBridge and imports the schemas from `api-events`.
- Approved dependencies: `@aws-sdk/client-eventbridge`. ADR records it.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-001 - event-schemas | ravintio-implement | Schemas and a validator with unit tests |
| REQ-002 - event-emission | ravintio-implement | One event per write, tested per route |
| REQ-003 - eventbridge-publisher | ravintio-implement | Batching and retry logic needs unit tests |
| REQ-004 - publisher-settings | ravintio-implement | Start-up settings and their errors |
| REQ-005 - system-event-flow | ravintio-implement | A local fake and Playwright tests |
| REQ-006 - mac-bus-check | ravintio-implement | A doc with its manifest |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 08 Dec 2026 @ 05:48 AM UTC
