# Execution Plan - API events on Amazon EventBridge

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Version:** 0.3.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-001-event-schemas.md](requirements/req-001-event-schemas.md) | One JSON Schema per event type, the types, and a validator in `src/api-events` |
| [req-002-event-emission.md](requirements/req-002-event-emission.md) | Each successful write emits one event of the matching type |
| [req-003-eventbridge-publisher.md](requirements/req-003-eventbridge-publisher.md) | An outbox drains to EventBridge in batches of 10, with retry and backoff |
| [req-004-publisher-settings.md](requirements/req-004-publisher-settings.md) | `EVENTS_PUBLISHER` picks `none` or `eventbridge`, and `none` needs no AWS setting |
| [req-005-system-event-flow.md](requirements/req-005-system-event-flow.md) | A system test reads the events at a local fake EventBridge |
| [req-006-mac-bus-check.md](requirements/req-006-mac-bus-check.md) | The Mac run guide checks a real bus |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Create a 3-line order with the publisher on | p95 under 100 ms | 200 sequential `POST /api/v1/orders` calls in a system test (REQ-005 AC-3) |
| NFR-002 | Performance | Event delay from write to arrival at the fake | p95 under 2 s | 100 writes in a system test (REQ-005 AC-3) |
| NFR-003 | Privacy | No event body in the logs | 0 log lines hold a customer name or email | A unit test reads the drainer log stream (REQ-003 AC-3) |
| NFR-004 | Security | No AWS credential in the repo | 0 secret scan findings on the diff | The P3 security review |

## API Summary

The REST contract in `src/core-api/openapi.yaml` keeps its 19 operations unchanged. The new interface is the event contract in `src/api-events/schemas/`.

| Event type | Emitted by | `data` | Feature |
|------------|-----------|--------|---------|
| `product.created`, `product.updated` | `POST`, `PATCH /api/v1/products` | The product | REQ-002 |
| `product.deleted` | `DELETE /api/v1/products/{id}` | `{ id }` | REQ-002 |
| `category.created`, `category.updated` | `POST`, `PATCH /api/v1/categories` | The category | REQ-002 |
| `category.deleted` | `DELETE /api/v1/categories/{id}` | `{ id }` | REQ-002 |
| `customer.created`, `customer.updated` | `POST`, `PATCH /api/v1/customers` | The customer | REQ-002 |
| `customer.deleted` | `DELETE /api/v1/customers/{id}` | `{ id }` | REQ-002 |
| `order.created` | `POST /api/v1/orders` | The order | REQ-002 |
| `order.status-changed` | `PATCH /api/v1/orders/{id}/status` | `order`, `previousStatus`, `status` | REQ-002 |

## Data Model Summary

The outbox shape lands in `src/core-api/docs/data-contract.md`. `api-events` owns no data.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Outbox entry | core-api | event `id`, `type`, `occurredAt`, `data`, try count, next try time | One per emitted event. Copies the resource at write time |

## Component Interactions

```mermaid
flowchart LR
    P[Partner client] -->|REST with x-api-key| C[core-api routes]
    C --> S[(In-memory stores)]
    C -->|enqueue, no await| O[(Outbox)]
    O --> D[Drainer]
    D -->|PutEvents, 10 per call| EB[Amazon EventBridge bus]
    AE[api-events schemas] -.->|types and validateEvent| C
    AE -.->|row 4 reads| R4[Svix dispatcher]
    EB -.->|row 4 rule| R4
```

## Pass signal paths

Skipped. No requirement judges another component by its exit code.

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | 20 `buildApp(` calls in `src/core-api/tests/unit/`. A new optional `events` option keeps them valid. The default sink is the no-op sink | U2-core-api-events |
| Public interface change | `tests/unit/test-req-004-api-key-auth.test.ts:59` expects `buildApp` to throw on no key. The settings check must not run before that check | U2-core-api-events |
| Output change | `tests/unit/test-nfr-003-log-privacy.test.ts:23` reads the log stream of a customer create. The drainer must add no line with the body | U2-core-api-events |
| Output change | none found for the HTTP bodies. No route changes its response | U2-core-api-events |
| Schema or data shape change | none found. No fixture or data contract shape in the tests changes | U2-core-api-events |
| New test file | none found. Vitest in `src/api-events/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-api-events |
| New test file | none found. Vitest picks up `tests/unit/**/*.test.ts` through `src/core-api/vitest.config.ts` | U2-core-api-events |
| New test file | `src/core-api/playwright.config.ts` starts one `webServer`. It needs a second for the fake, and new env vars for `core-api`. Playwright picks up `tests/system/**/*.spec.ts` | U3-system-tests |
| Workflow job or step edit | none found. `.github/workflows/ci.yml` runs every workspace through the root scripts, so no job changes | U3-system-tests |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/api-events/ | new | U1-api-events |
| package.json | 12729a1 | U1-api-events |
| tsconfig.base.json | 12729a1 | U1-api-events |
| package-lock.json | 12729a1 | U2-core-api-events |
| src/core-api/package.json | 12729a1 | U2-core-api-events |
| src/core-api/src/app.ts | 7cf7153 | U2-core-api-events |
| src/core-api/src/server.ts | 12729a1 | U2-core-api-events |
| src/core-api/src/routes/products.ts | 7cf7153 | U2-core-api-events |
| src/core-api/src/routes/categories.ts | 7cf7153 | U2-core-api-events |
| src/core-api/src/routes/customers.ts | 7cf7153 | U2-core-api-events |
| src/core-api/src/routes/orders.ts | 7cf7153 | U2-core-api-events |
| src/core-api/src/events/ | new | U2-core-api-events |
| src/core-api/tests/unit/ | 7cf7153 | U2-core-api-events |
| src/core-api/playwright.config.ts | 12729a1 | U3-system-tests |
| src/core-api/tests/system/support.ts | 7cf7153 | U3-system-tests |
| src/core-api/tests/system/fake-eventbridge.ts | new | U3-system-tests |
| src/core-api/component.yml | 7cf7153 | U4-living-docs |
| src/core-api/docs/ | 7cf7153 | U4-living-docs |
| src/api-events/component.yml | new | U4-living-docs |
| src/api-events/docs/ | new | U4-living-docs |
| docs/mac-run-guide.md | 12729a1 | U4-living-docs |
| docs/api-index.md | 7cf7153 | U4-living-docs |
| docs/architecture-overview.md | 7cf7153 | U4-living-docs |
| docs/decisions-index.md | 7cf7153 | U4-living-docs |
| docs/component-registry.md | 7cf7153 | U4-living-docs |
| docs/dependency-graph.md | 12729a1 | U4-living-docs |
| product.yml | 7cf7153 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-api-events | none | src/api-events/package.json, src/api-events/tsconfig.json, src/api-events/vitest.config.ts, src/api-events/schemas/, src/api-events/src/, src/api-events/tests/ | 1 | U2 imports its types and validator | package-lock.json |
| U2-core-api-events | U1-api-events | src/core-api/package.json, src/core-api/src/, src/core-api/tests/unit/ | 2 | U3 and U4 need the outbox, the drainer, and the settings | package-lock.json |
| U3-system-tests | U2-core-api-events | src/core-api/playwright.config.ts, src/core-api/tests/system/ | 3 | none | port:3000, port:4010 |
| U4-living-docs | U2-core-api-events | src/core-api/component.yml, src/core-api/docs/, src/api-events/component.yml, src/api-events/docs/, docs/mac-run-guide.md, docs/api-index.md, docs/architecture-overview.md, docs/decisions-index.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 3 | none | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | A local HTTP fake of the `PutEvents` JSON protocol is close enough for CI | The Mac check fails, and the fake needs the missing detail |
| A-002 | The SDK accepts static dummy credentials with an `endpoint` override | Tests set a custom credential provider in code |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
