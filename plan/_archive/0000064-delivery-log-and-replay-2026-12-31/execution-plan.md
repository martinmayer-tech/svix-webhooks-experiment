# Execution Plan - Delivery log and replay

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Version:** 0.22.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2301-delivery-log.md](requirements/req-2301-delivery-log.md) | A partner reads the attempts of its own endpoint, with status, response, and event type |
| [req-2302-retry.md](requirements/req-2302-retry.md) | A partner sends one message to one endpoint again |
| [req-2303-replay.md](requirements/req-2303-replay.md) | A partner replays the failed messages of one endpoint from a date |
| [req-2304-test-event.md](requirements/req-2304-test-event.md) | A partner sends a test event that passes the schema check of its receiver |
| [req-2305-portal-page.md](requirements/req-2305-portal-page.md) | The portal page shows the log, and sends again |
| [req-2306-self-repair.md](requirements/req-2306-self-repair.md) | A partner finds and repairs a failed delivery on the page |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2301 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2302 AC-1, AC-2 |
| AC-3 | REQ-2303 AC-1, AC-2, AC-3 |
| AC-4 | REQ-2304 AC-1, AC-2, AC-3 |
| AC-5 | REQ-2305 AC-1, AC-2 |
| AC-6 | REQ-2306 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Attempts of another partner in a reply | 0 | REQ-2301 AC-3 |
| NFR-002 | Performance | A page of 20 attempts, p95 | 500 ms | The REQ-2301 system spec |

## API Summary

`partner-portal` gains four paths under `/v1/endpoints/{endpointId}`: `attempts`, `messages/{messageId}/retry`, `replay`, and `test`. `plan/current/openapi-spec.yaml` records them.

## Data Model Summary

No stored data changes. Each event schema gains `examples`.

## Component Interactions

```mermaid
flowchart LR
    P[Partner on the page] --> L[Read attempts]
    L --> F{failed?}
    F -->|one| R[Retry]
    F -->|many| Y[Replay since a date]
    R --> S[Svix sends again]
    Y --> S
    S --> L
```

## Test impact

The scan grepped the test folders for the portal contract, the route list, the fake Svix, and the event schemas.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `tests/unit/fake-svix.ts` must hold the five port operations | U1-delivery-api |
| Public interface change | Portal tests that list each route or operation | U1-delivery-api |

## Branch-point reads

Base: `origin/main` at `10dae1d`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-portal/src/deliveries.ts | new | U1-delivery-api |
| src/partner-portal/src/svix-port.ts | b119558 | U1-delivery-api |
| src/partner-portal/src/svix-api.ts | b119558 | U1-delivery-api |
| src/partner-portal/src/app.ts | b119558 | U1-delivery-api |
| src/partner-portal/openapi.yaml | b119558 | U1-delivery-api |
| src/partner-portal/tests/unit/fake-svix.ts | b119558 | U1-delivery-api |
| src/partner-portal/tests/unit/test-req-2301-delivery-log.test.ts | new | U1-delivery-api |
| src/partner-portal/tests/unit/test-req-2302-send-again.test.ts | new | U1-delivery-api |
| src/partner-portal/tests/system/support.ts | b119558 | U1-delivery-api |
| src/partner-portal/tests/system/req-2301-delivery-log.spec.ts | new | U1-delivery-api |
| src/api-events/schemas/product.created.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/product.updated.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/product.deleted.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/category.created.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/category.updated.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/category.deleted.schema.json | 4fdcae2 | U2-test-event |
| src/api-events/schemas/customer.created.schema.json | 10dae1d | U2-test-event |
| src/api-events/schemas/customer.updated.schema.json | 10dae1d | U2-test-event |
| src/api-events/schemas/customer.deleted.schema.json | 10dae1d | U2-test-event |
| src/api-events/schemas/order.created.schema.json | 10dae1d | U2-test-event |
| src/api-events/schemas/order.status-changed.schema.json | 10dae1d | U2-test-event |
| src/api-events/tests/unit/test-req-2304-examples.test.ts | new | U2-test-event |
| src/partner-portal/tests/unit/test-req-2304-test-event.test.ts | new | U2-test-event |
| src/partner-portal/public/index.html | 8b6018b | U3-page |
| src/partner-portal/public/app.js | b119558 | U3-page |
| src/end-to-end/tests/system/support.ts | 10dae1d | U3-page |
| src/end-to-end/tests/system/req-2306-self-repair.spec.ts | new | U3-page |
| src/partner-portal/component.yml | b119558 | U4-living-docs |
| src/partner-portal/docs/interface-contract.md | b119558 | U4-living-docs |
| src/partner-portal/docs/quirks.md | b119558 | U4-living-docs |
| src/partner-portal/docs/risk.md | b119558 | U4-living-docs |
| src/partner-portal/docs/test-coverage.md | b119558 | U4-living-docs |
| src/api-events/component.yml | 10dae1d | U4-living-docs |
| src/api-events/docs/interface-contract.md | 10dae1d | U4-living-docs |
| src/api-events/docs/test-coverage.md | 10dae1d | U4-living-docs |
| src/end-to-end/docs/test-coverage.md | 10dae1d | U4-living-docs |
| src/end-to-end/component.yml | 10dae1d | U4-living-docs |
| docs/mac-run-guide.md | 10dae1d | U4-living-docs |
| docs/architecture-overview.md | 10dae1d | U4-living-docs |
| docs/api-index.md | 10dae1d | U4-living-docs |
| docs/decisions-index.md | 10dae1d | U4-living-docs |
| docs/component-registry.md | 10dae1d | U4-living-docs |
| product.yml | 10dae1d | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-delivery-api | none | src/partner-portal/src/deliveries.ts, src/partner-portal/src/svix-port.ts, src/partner-portal/src/svix-api.ts, src/partner-portal/src/app.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/fake-svix.ts, src/partner-portal/tests/unit/test-req-2301-delivery-log.test.ts, src/partner-portal/tests/unit/test-req-2302-send-again.test.ts, src/partner-portal/tests/system/support.ts, src/partner-portal/tests/system/req-2301-delivery-log.spec.ts | 1 | The next unit writes to the same app | Svix |
| U2-test-event | U1-delivery-api | src/api-events/schemas/product.created.schema.json, src/api-events/schemas/product.updated.schema.json, src/api-events/schemas/product.deleted.schema.json, src/api-events/schemas/category.created.schema.json, src/api-events/schemas/category.updated.schema.json, src/api-events/schemas/category.deleted.schema.json, src/api-events/schemas/customer.created.schema.json, src/api-events/schemas/customer.updated.schema.json, src/api-events/schemas/customer.deleted.schema.json, src/api-events/schemas/order.created.schema.json, src/api-events/schemas/order.status-changed.schema.json, src/api-events/tests/unit/test-req-2304-examples.test.ts, src/partner-portal/tests/unit/test-req-2304-test-event.test.ts | 2 | It adds one route to the finished module | none |
| U3-page | U1-delivery-api, U2-test-event | src/partner-portal/public/index.html, src/partner-portal/public/app.js, src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-2306-self-repair.spec.ts | 3 | The page calls each route | Svix |
| U4-living-docs | U1-delivery-api, U2-test-event, U3-page | src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/api-events/component.yml, src/api-events/docs/interface-contract.md, src/api-events/docs/test-coverage.md, src/end-to-end/docs/test-coverage.md, src/end-to-end/component.yml, docs/mac-run-guide.md, docs/architecture-overview.md, docs/api-index.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix keeps attempts for at least 14 days | The log is shorter, and a replay reaches fewer events |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
