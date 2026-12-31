# Execution Plan - Partner data isolation

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Version:** 0.21.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2201-owned-records.md](requirements/req-2201-owned-records.md) | Each customer names its partner, and each order takes the partner of its customer |
| [req-2202-partner-keys.md](requirements/req-2202-partner-keys.md) | A partner key reaches the customers and orders of its partner only |
| [req-2203-key-settings.md](requirements/req-2203-key-settings.md) | A bad key setting stops the start and shows no key |
| [req-2204-owned-events.md](requirements/req-2204-owned-events.md) | Each customer and order event names its partner, or fails its schema |
| [req-2205-routed-dispatch.md](requirements/req-2205-routed-dispatch.md) | An owned event makes one Svix message, at its partner |
| [req-2206-two-partners.md](requirements/req-2206-two-partners.md) | Two partners run side by side on the whole system with no shared customer or order |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2201 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2202 AC-1, AC-2, AC-3 |
| AC-3 | REQ-2203 AC-1, AC-2 |
| AC-4 | REQ-2204 AC-1, AC-2 |
| AC-5 | REQ-2205 AC-1, AC-2, AC-3 |
| AC-6 | REQ-2206 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Owned events at another partner | 0 | REQ-2206 AC-1 |
| NFR-002 | Performance | Svix messages for one owned event | 1 | REQ-2205 AC-1 |

## API Summary

Customers and orders gain `partnerId`. Each catalogue write gains a 403 reply. `plan/current/openapi-spec.yaml` records both.

## Data Model Summary

The in-memory customer and order records gain `partnerId`. Five event schemas gain the same required field.

## Component Interactions

```mermaid
flowchart LR
    W[Write in core-api] --> E[Event] --> T{owned event?}
    T -->|no| A[Every application]
    T -->|yes| K{application exists?}
    K -->|yes| O[The owner only]
    K -->|no| L[Nobody, and one error line]
```

## Test impact

The scan grepped the test folders for customer creates, `order.` and `customer.` events, and `apiKeys`.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | Each `core-api` test that creates a customer | U1-owned-records |
| Public interface change | `test-req-001-event-schemas` and the event samples in three components | U1-owned-records |
| Public interface change | `test-req-303` sends an order event to two applications | U3-routed-dispatch |
| Public interface change | `req-305` and `req-901` expect order events at every partner | U3-routed-dispatch |

## Branch-point reads

Base: `origin/main` at `c5c8308`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/customers.ts | 7cf7153 | U1-owned-records |
| src/core-api/src/orders.ts | 7cf7153 | U1-owned-records |
| src/core-api/src/routes/customers.ts | 17b9d3f | U1-owned-records |
| src/core-api/src/routes/orders.ts | 17b9d3f | U1-owned-records |
| src/core-api/src/routes/common.ts | 7cf7153 | U1-owned-records |
| src/core-api/src/events/sink.ts | 17b9d3f | U1-owned-records |
| src/core-api/openapi.yaml | feccbc0 | U1-owned-records |
| src/api-events/src/types.ts | 4fdcae2 | U1-owned-records |
| src/api-events/schemas/customer.created.schema.json | 4fdcae2 | U1-owned-records |
| src/api-events/schemas/customer.updated.schema.json | 4fdcae2 | U1-owned-records |
| src/api-events/schemas/customer.deleted.schema.json | 4fdcae2 | U1-owned-records |
| src/api-events/schemas/order.created.schema.json | 4fdcae2 | U1-owned-records |
| src/api-events/schemas/order.status-changed.schema.json | 4fdcae2 | U1-owned-records |
| src/core-api/tests/unit/test-req-2201-owned-records.test.ts | new | U1-owned-records |
| src/api-events/tests/unit/test-req-2204-owned-events.test.ts | new | U1-owned-records |
| src/partner-receiver/tests/system/support.ts | 6ffb628 | U1-owned-records |
| src/partner-site/tests/system/support.ts | 6ffb628 | U1-owned-records |
| src/core-api/src/auth.ts | 6ffb628 | U2-partner-keys |
| src/core-api/src/keys.ts | new | U2-partner-keys |
| src/core-api/src/app.ts | 0fb2c88 | U2-partner-keys |
| src/core-api/src/server.ts | 05bf65f | U2-partner-keys |
| src/core-api/tests/unit/test-req-2202-partner-keys.test.ts | new | U2-partner-keys |
| src/core-api/tests/unit/test-req-2203-key-settings.test.ts | new | U2-partner-keys |
| src/webhook-dispatcher/src/types.ts | 67185f2 | U3-routed-dispatch |
| src/webhook-dispatcher/src/sender.ts | 21bdd31 | U3-routed-dispatch |
| src/webhook-dispatcher/src/consumer.ts | aa47c61 | U3-routed-dispatch |
| src/webhook-dispatcher/tests/unit/test-req-2205-routed-dispatch.test.ts | new | U3-routed-dispatch |
| src/webhook-dispatcher/tests/system/req-305-system-dispatch-flow.spec.ts | 67185f2 | U3-routed-dispatch |
| src/end-to-end/tests/system/support.ts | b119558 | U3-routed-dispatch |
| src/end-to-end/tests/system/req-901-full-flow.spec.ts | 6ffb628 | U3-routed-dispatch |
| src/end-to-end/tests/system/req-2206-two-partners.spec.ts | new | U3-routed-dispatch |
| src/core-api/component.yml | 0fb2c88 | U4-living-docs |
| src/core-api/docs/interface-contract.md | 0fb2c88 | U4-living-docs |
| src/core-api/docs/data-contract.md | 0fb2c88 | U4-living-docs |
| src/core-api/docs/quirks.md | 0fb2c88 | U4-living-docs |
| src/core-api/docs/risk.md | 0fb2c88 | U4-living-docs |
| src/core-api/docs/test-coverage.md | 0fb2c88 | U4-living-docs |
| src/api-events/component.yml | aa47c61 | U4-living-docs |
| src/api-events/docs/interface-contract.md | aa47c61 | U4-living-docs |
| src/webhook-dispatcher/component.yml | b119558 | U4-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 21bdd31 | U4-living-docs |
| src/webhook-dispatcher/docs/quirks.md | b119558 | U4-living-docs |
| src/end-to-end/docs/test-coverage.md | 49f51ab | U4-living-docs |
| docs/mac-run-guide.md | b119558 | U4-living-docs |
| docs/architecture-overview.md | b119558 | U4-living-docs |
| docs/api-index.md | b119558 | U4-living-docs |
| docs/decisions-index.md | b119558 | U4-living-docs |
| docs/component-registry.md | b119558 | U4-living-docs |
| product.yml | b119558 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-owned-records | none | src/core-api/src/customers.ts, src/core-api/src/orders.ts, src/core-api/src/routes/customers.ts, src/core-api/src/routes/orders.ts, src/core-api/src/routes/common.ts, src/core-api/src/events/sink.ts, src/core-api/openapi.yaml, src/api-events/src/types.ts, src/api-events/schemas/customer.created.schema.json, src/api-events/schemas/customer.updated.schema.json, src/api-events/schemas/customer.deleted.schema.json, src/api-events/schemas/order.created.schema.json, src/api-events/schemas/order.status-changed.schema.json, src/core-api/tests/unit/test-req-2201-owned-records.test.ts, src/api-events/tests/unit/test-req-2204-owned-events.test.ts, src/partner-receiver/tests/system/support.ts, src/partner-site/tests/system/support.ts | 1 | The next unit writes the same routes | none |
| U2-partner-keys | U1-owned-records | src/core-api/src/auth.ts, src/core-api/src/keys.ts, src/core-api/src/app.ts, src/core-api/src/server.ts, src/core-api/src/routes/customers.ts, src/core-api/src/routes/orders.ts, src/core-api/openapi.yaml, src/core-api/tests/unit/test-req-2202-partner-keys.test.ts, src/core-api/tests/unit/test-req-2203-key-settings.test.ts | 2 | The end-to-end proof needs partner keys | none |
| U3-routed-dispatch | U1-owned-records, U2-partner-keys | src/webhook-dispatcher/src/types.ts, src/webhook-dispatcher/src/sender.ts, src/webhook-dispatcher/src/consumer.ts, src/webhook-dispatcher/tests/unit/test-req-2205-routed-dispatch.test.ts, src/webhook-dispatcher/tests/system/req-305-system-dispatch-flow.spec.ts, src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-901-full-flow.spec.ts, src/end-to-end/tests/system/req-2206-two-partners.spec.ts | 3 | It reads the event field from the first unit | Svix |
| U4-living-docs | U1-owned-records, U2-partner-keys, U3-routed-dispatch | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/data-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/api-events/component.yml, src/api-events/docs/interface-contract.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/end-to-end/docs/test-coverage.md, docs/mac-run-guide.md, docs/architecture-overview.md, docs/api-index.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The catalogue is the same for every partner | A partner sees product events that it should not |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
