# Execution Plan - Svix webhook dispatch from EventBridge

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-301-event-type-registry.md](requirements/req-301-event-type-registry.md) | At start the dispatcher creates or updates the 11 event types in Svix |
| [req-302-sqs-consumer.md](requirements/req-302-sqs-consumer.md) | Long-poll SQS, validate each event, and delete only after a send succeeds |
| [req-303-svix-sender.md](requirements/req-303-svix-sender.md) | One Svix message per event in every application, with 409 counted as sent |
| [req-304-dispatcher-settings-and-health.md](requirements/req-304-dispatcher-settings-and-health.md) | Settings with clear start errors, and `GET /health` |
| [req-305-system-dispatch-flow.md](requirements/req-305-system-dispatch-flow.md) | Playwright drives `core-api` writes into a real Svix server |
| [req-306-mac-dispatch-check.md](requirements/req-306-mac-dispatch-check.md) | A Compose file and the Mac guide checks for a real queue and rule |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Dispatch delay from SQS enqueue to Svix message | p95 under 2 s | 50 events in a system test (REQ-305 AC-3) |
| NFR-002 | Privacy | No payload in the logs | 0 log lines hold a customer name or email | A unit test reads the consumer log stream (REQ-302 AC-3) |
| NFR-003 | Security | No Svix token, JWT secret, or AWS credential in the repo or a log | 0 secret scan findings on the diff, and 0 settings errors that hold the token | The P3 security review and REQ-304 AC-2 |

## API Summary

The dispatcher serves one HTTP route and calls three Svix operations. `core-api` and its 19 operations don't change.

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| `GET /health` | served | Liveness, 200 with `{ "status": "ok" }` | REQ-304 |
| SQS `ReceiveMessage`, `DeleteMessage` | called | Long poll of up to 10, then delete each sent message | REQ-302 |
| Svix `POST /api/v1/event-type/`, `PUT /api/v1/event-type/{name}/` | called | Upsert the 11 types | REQ-301 |
| Svix `GET /api/v1/app/` | called | List every application, page by page | REQ-303 |
| Svix `POST /api/v1/app/{app_id}/msg/` | called | Create one message per event per application | REQ-303 |

## Data Model Summary

The dispatcher owns no data, so it has no data contract. Svix owns its PostgreSQL (ADR-0014).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Svix event type | Svix server | `name`, `description`, `schemas["1"]` | One per `api-events` type |
| Svix application | Svix server | `id`, `uid` (partner id), `name` | One per partner. Row 5 creates them |
| Svix message | Svix server | `id`, `eventType`, `eventId`, `payload` | One per event per application |

## Component Interactions

```mermaid
flowchart LR
    C[core-api] -->|PutEvents| EB[Amazon EventBridge bus]
    EB -->|rule: source core-api| Q[(SQS dispatch queue)]
    Q -->|5 failed receives| DLQ[(Dead-letter queue)]
    Q -->|ReceiveMessage, long poll| D[webhook-dispatcher]
    AE[api-events] -.->|EVENT_TYPES, schemas, validateEvent| D
    D -->|event types at start| S[Svix server]
    D -->|one message per application| S
    S --> PG[(Svix PostgreSQL)]
    S -.->|row 5 and 6| P[Partner endpoints]
```

## Pass signal paths

Skipped. No requirement judges another component by its exit code.

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | none found. No existing signature, route, or event payload changes | U2-dispatcher-core |
| Schema or data shape change | none found. No fixture or data contract changes | U2-dispatcher-core |
| Output change | none found. `core-api` prints the same lines | U2-dispatcher-core |
| New test file | none found. `src/webhook-dispatcher/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-dispatcher-scaffold |
| New test file | none found. `src/webhook-dispatcher/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace | U3-system-tests |
| Workflow job or step edit | none found for `ci.yml` or `build-and-test` in the test folders. The `build-and-test` job gains PostgreSQL and Svix service containers and their settings | U3-system-tests |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/webhook-dispatcher/package.json | new | U1-dispatcher-scaffold |
| src/webhook-dispatcher/tsconfig.json | new | U1-dispatcher-scaffold |
| src/webhook-dispatcher/vitest.config.ts | new | U1-dispatcher-scaffold |
| package-lock.json | 4fdcae2 | U1-dispatcher-scaffold |
| src/webhook-dispatcher/src/ | new | U2-dispatcher-core |
| src/webhook-dispatcher/tests/unit/ | new | U2-dispatcher-core |
| src/webhook-dispatcher/playwright.config.ts | new | U3-system-tests |
| src/webhook-dispatcher/tests/system/ | new | U3-system-tests |
| .github/workflows/ci.yml | 12729a1 | U3-system-tests |
| src/webhook-dispatcher/deploy/compose.yaml | new | U4-living-docs |
| src/webhook-dispatcher/component.yml | new | U4-living-docs |
| src/webhook-dispatcher/docs/ | new | U4-living-docs |
| src/README.md | 883e3bc | U4-living-docs |
| docs/mac-run-guide.md | 4fdcae2 | U4-living-docs |
| docs/api-index.md | 4fdcae2 | U4-living-docs |
| docs/architecture-overview.md | 4fdcae2 | U4-living-docs |
| docs/decisions-index.md | 4fdcae2 | U4-living-docs |
| docs/component-registry.md | 4fdcae2 | U4-living-docs |
| docs/dependency-graph.md | 4fdcae2 | U4-living-docs |
| product.yml | 4fdcae2 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-dispatcher-scaffold | none | src/webhook-dispatcher/package.json, src/webhook-dispatcher/tsconfig.json, src/webhook-dispatcher/vitest.config.ts, package-lock.json | 1 | U2 needs the workspace and its dependencies | package-lock.json |
| U2-dispatcher-core | U1-dispatcher-scaffold | src/webhook-dispatcher/src/, src/webhook-dispatcher/tests/unit/ | 2 | U3 and U4 need the registry, consumer, sender, and settings | none |
| U3-system-tests | U2-dispatcher-core | src/webhook-dispatcher/playwright.config.ts, src/webhook-dispatcher/tests/system/, .github/workflows/ci.yml | 3 | none | port:3000, port:3100, port:4020, port:8071 |
| U4-living-docs | U2-dispatcher-core | src/webhook-dispatcher/deploy/compose.yaml, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/, src/README.md, docs/mac-run-guide.md, docs/api-index.md, docs/architecture-overview.md, docs/decisions-index.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 3 | none | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | A local HTTP fake of the SQS JSON protocol is close enough for CI | The Mac check fails, and the fake needs the missing detail |
| A-002 | Svix server v1.105.0 accepts the `svix` 2.11.2 calls | The system tests fail, and the agent pins a matching pair |
| A-003 | Svix refuses a second message with the same `eventId` in one application | A repeat creates a second webhook. A P1 probe returned 409 |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
