# Execution Plan - Dispatch delay by partner count

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Version:** 0.19.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2001-calls-in-flight.md](requirements/req-2001-calls-in-flight.md) | The cap and its setting |
| [req-2002-partner-count.md](requirements/req-2002-partner-count.md) | The load spec and the measured table |
| [req-2003-clean-test-server.md](requirements/req-2003-clean-test-server.md) | The clean-up after each suite |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2001 AC-1 |
| AC-2 | REQ-2002 AC-1, AC-2 |
| AC-3 | REQ-2003 AC-1 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Dispatch delay at 100 partners and 5 events a second | p95 under 2 s | REQ-2002 AC-1 |

## API Summary

The run adds no path, field, or reply. `plan/current/openapi-spec.yaml` records that.

## Data Model Summary

No stored data changes.

## Component Interactions

```mermaid
flowchart LR
    Q[SQS batch of up to 10] --> P[one call per event and partner]
    P --> C{fewer than SVIX_MAX_IN_FLIGHT open?}
    C -->|yes| S[Svix create message]
    C -->|no| W[wait for an answer] --> C
```

## Test impact

The scan grepped `src/webhook-dispatcher/tests` for `createSender` and the settings shape.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `test-req-304` compares the whole settings object | U1-calls-in-flight |

## Branch-point reads

Base: `origin/main` at `0fb2c88`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/webhook-dispatcher/src/sender.ts | 47ad832 | U1-calls-in-flight |
| src/webhook-dispatcher/src/settings.ts | 05bf65f | U1-calls-in-flight |
| src/webhook-dispatcher/src/server.ts | 05bf65f | U1-calls-in-flight |
| src/webhook-dispatcher/tests/unit/test-req-2001-calls-in-flight.test.ts | new | U1-calls-in-flight |
| src/webhook-dispatcher/tests/unit/test-req-304-dispatcher-settings-and-health.test.ts | 67185f2 | U1-calls-in-flight |
| src/webhook-dispatcher/tests/system/req-2002-partner-count.spec.ts | new | U2-measure-and-clean |
| src/webhook-dispatcher/tests/system/svix-clean-up.ts | new | U2-measure-and-clean |
| src/webhook-dispatcher/playwright.config.ts | 0fb2c88 | U2-measure-and-clean |
| src/partner-portal/playwright.config.ts | feccbc0 | U2-measure-and-clean |
| src/partner-receiver/playwright.config.ts | 6ffb628 | U2-measure-and-clean |
| src/tracing/playwright.config.ts | 6ffb628 | U2-measure-and-clean |
| src/end-to-end/playwright.config.ts | 6ffb628 | U2-measure-and-clean |
| src/webhook-dispatcher/component.yml | 05bf65f | U3-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 05bf65f | U3-living-docs |
| src/webhook-dispatcher/docs/quirks.md | 05bf65f | U3-living-docs |
| src/webhook-dispatcher/docs/risk.md | 05bf65f | U3-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | 05bf65f | U3-living-docs |
| src/webhook-dispatcher/docs/README.md | 47ad832 | U3-living-docs |
| docs/architecture-overview.md | 0fb2c88 | U3-living-docs |
| docs/decisions-index.md | 0fb2c88 | U3-living-docs |
| docs/component-registry.md | 0fb2c88 | U3-living-docs |
| product.yml | 0fb2c88 | U3-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-calls-in-flight | none | src/webhook-dispatcher/src/sender.ts, src/webhook-dispatcher/src/settings.ts, src/webhook-dispatcher/src/server.ts, src/webhook-dispatcher/tests/unit/test-req-2001-calls-in-flight.test.ts, src/webhook-dispatcher/tests/unit/test-req-304-dispatcher-settings-and-health.test.ts | 1 | The spec measures the changed sender | none |
| U2-measure-and-clean | U1-calls-in-flight | src/webhook-dispatcher/tests/system/req-2002-partner-count.spec.ts, src/webhook-dispatcher/tests/system/svix-clean-up.ts, src/webhook-dispatcher/playwright.config.ts, src/partner-portal/playwright.config.ts, src/partner-receiver/playwright.config.ts, src/tracing/playwright.config.ts, src/end-to-end/playwright.config.ts | 2 | The docs hold its numbers | the Svix server |
| U3-living-docs | U1-calls-in-flight, U2-measure-and-clean | src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/webhook-dispatcher/docs/risk.md, src/webhook-dispatcher/docs/test-coverage.md, src/webhook-dispatcher/docs/README.md, docs/architecture-overview.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 3 | It describes the finished code | none |

The agent builds all three units in its own context, because each one depends on the last.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | A partner sees at most a few events a second | The delay grows past 2 s |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
