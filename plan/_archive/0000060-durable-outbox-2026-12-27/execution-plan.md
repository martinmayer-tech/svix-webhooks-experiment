# Execution Plan - Durable event outbox

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Version:** 0.18.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1901-outbox-file.md](requirements/req-1901-outbox-file.md) | The file, its setting, and a disk fault |
| [req-1902-restart.md](requirements/req-1902-restart.md) | The read at start, damage, and a second process |
| [req-1903-outage.md](requirements/req-1903-outage.md) | The retry rule and the stop |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1902 AC-1 |
| AC-2 | REQ-1903 AC-1 |
| AC-3 | REQ-1903 AC-3 |
| AC-4 | REQ-1902 AC-2 |
| AC-5 | REQ-1902 AC-3 |
| AC-6 | REQ-1901 AC-3 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Create latency with the file on | p95 under 100 ms | The latency specs of `core-api` |
| NFR-002 | Reliability | Events lost on `SIGKILL` | 0 | REQ-1902 AC-1 |
| NFR-003 | Performance | Load 10,000 kept events | within 2 s | REQ-1902 unit test |

## API Summary

The run adds no path, field, or reply. `plan/current/openapi-spec.yaml` records that.

## Data Model Summary

One file joins the data of `core-api`. `src/core-api/docs/migrations/proposed-outbox-file.md` holds the proposal.

## Component Interactions

```mermaid
flowchart LR
    W[write route] --> Q[queue in memory]
    W --> A[add line in the file]
    A --> R[2xx answer]
    Q --> D[drainer] --> B{bus accepts?}
    B -->|yes| K[done line]
    B -->|call failed| Z[wait up to 30 s] --> D
    S[start] -->|events with no done line| Q
```

## Test impact

The scan grepped `src/*/tests` for `EVENTS_PUBLISHER`, `createOutbox`, and `dropped`.

| Cause | Test | Unit |
|-------|------|------|
| Behaviour change | `test-req-003` expects a drop after 5 thrown calls | U1-outbox-file |
| Public interface change | `test-req-004` and `test-req-1803` load the publisher with no file | U1-outbox-file |
| Public interface change | Three system set-ups start `core-api` with `eventbridge` | U2-crash-flow |
| Doc text | `test-req-1301` reads the data contract | U3-living-docs |

## Branch-point reads

Base: `origin/main` at `05bf65f`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/docs/migrations/proposed-outbox-file.md | new | U1-outbox-file |
| src/core-api/src/events/outbox-file.ts | new | U1-outbox-file |
| src/core-api/src/events/outbox.ts | 17b9d3f | U1-outbox-file |
| src/core-api/src/events/settings.ts | 05bf65f | U1-outbox-file |
| src/core-api/tests/unit/test-req-1901-outbox-file.test.ts | new | U1-outbox-file |
| src/core-api/tests/unit/test-req-1902-restart.test.ts | new | U1-outbox-file |
| src/core-api/tests/unit/test-req-1903-outage.test.ts | new | U1-outbox-file |
| src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts | 4fdcae2 | U1-outbox-file |
| src/core-api/tests/unit/test-req-004-publisher-settings.test.ts | 4fdcae2 | U1-outbox-file |
| src/core-api/tests/unit/test-req-1803-outbound-check.test.ts | 05bf65f | U1-outbox-file |
| src/core-api/tests/system/req-1902-crash-restart.spec.ts | new | U2-crash-flow |
| src/core-api/playwright.config.ts | feccbc0 | U2-crash-flow |
| src/webhook-dispatcher/playwright.config.ts | feccbc0 | U2-crash-flow |
| src/tracing/tests/system/req-805-system-trace-flow.spec.ts | 6ffb628 | U2-crash-flow |
| src/end-to-end/tests/system/support.ts | 6ffb628 | U2-crash-flow |
| src/core-api/component.yml | 05bf65f | U3-living-docs |
| src/core-api/docs/data-contract.md | 17b9d3f | U3-living-docs |
| src/core-api/docs/interface-contract.md | 05bf65f | U3-living-docs |
| src/core-api/docs/quirks.md | 05bf65f | U3-living-docs |
| src/core-api/docs/risk.md | 05bf65f | U3-living-docs |
| src/core-api/docs/test-coverage.md | 05bf65f | U3-living-docs |
| src/core-api/docs/purpose.md | 47ad832 | U3-living-docs |
| src/core-api/docs/scope.md | 47ad832 | U3-living-docs |
| docs/mac-run-guide.md | 05bf65f | U3-living-docs |
| docs/architecture-overview.md | 05bf65f | U3-living-docs |
| docs/component-registry.md | 05bf65f | U3-living-docs |
| docs/decisions-index.md | 05bf65f | U3-living-docs |
| product.yml | 05bf65f | U3-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-outbox-file | none | src/core-api/docs/migrations/proposed-outbox-file.md, src/core-api/src/events/outbox-file.ts, src/core-api/src/events/outbox.ts, src/core-api/src/events/settings.ts, src/core-api/tests/unit/test-req-1901-outbox-file.test.ts, src/core-api/tests/unit/test-req-1902-restart.test.ts, src/core-api/tests/unit/test-req-1903-outage.test.ts, src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts, src/core-api/tests/unit/test-req-004-publisher-settings.test.ts, src/core-api/tests/unit/test-req-1803-outbound-check.test.ts | 1 | The other units use it | none |
| U2-crash-flow | U1-outbox-file | src/core-api/tests/system/req-1902-crash-restart.spec.ts, src/core-api/playwright.config.ts, src/webhook-dispatcher/playwright.config.ts, src/tracing/tests/system/req-805-system-trace-flow.spec.ts, src/end-to-end/tests/system/support.ts | 2 | It drives the finished service | ports 3000 and 4010 |
| U3-living-docs | U1-outbox-file, U2-crash-flow | src/core-api/component.yml, src/core-api/docs/data-contract.md, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/core-api/docs/purpose.md, src/core-api/docs/scope.md, docs/mac-run-guide.md, docs/architecture-overview.md, docs/component-registry.md, docs/decisions-index.md, product.yml | 3 | It describes the finished code | none |

The agent builds all three units in its own context, because each one depends on the last.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The file sits on a disk that outlives the process | A restart finds no file and loses the events |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
