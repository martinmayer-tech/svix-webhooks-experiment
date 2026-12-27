# Execution Plan - Rate limits on the public APIs

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Version:** 0.15.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1601-limiter.md](requirements/req-1601-limiter.md) | The limiter module, the address rule, and the settings |
| [req-1602-core-api-limits.md](requirements/req-1602-core-api-limits.md) | Address, key, and failure limits in `core-api` |
| [req-1603-portal-limits.md](requirements/req-1603-portal-limits.md) | Address, partner, and failure limits in the portal |
| [req-1604-bff-limits.md](requirements/req-1604-bff-limits.md) | The address limit in the BFF |
| [req-1605-receiver-limits.md](requirements/req-1605-receiver-limits.md) | The failure limit on the receiver reads |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1602 AC-1, REQ-1603 AC-3, REQ-1604 AC-1 |
| AC-2 | REQ-1602 AC-2, REQ-1603 AC-1, REQ-1605 AC-1 |
| AC-3 | REQ-1605 AC-2 |
| AC-4 | REQ-1602 to REQ-1605 |
| AC-5 | REQ-1601 AC-3 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Guess rate | At most 20 wrong credentials judged per address per minute | REQ-1602 AC-2 and REQ-1605 AC-1 |
| NFR-002 | Reliability | Bounded memory | At most 10,000 callers per limit | REQ-1601 AC-2 |
| NFR-003 | Performance | Read latency | `core-api` read p95 under 100 ms | The existing system specs |

## API Summary

The run adds no path. `plan/current/openapi-spec.yaml` holds the 429 reply that each service contract gains.

## Data Model Summary

The run adds no stored data. Each service holds its counts in memory for one window.

## Component Interactions

```mermaid
flowchart LR
    R[request] --> H{/health?}
    H -->|yes| OK[reply]
    H -->|no| A{address over 600?}
    A -->|yes| X[429]
    A -->|no| F{address at 20 failures?}
    F -->|yes| X
    F -->|no| C{credential right?}
    C -->|no, count it| U[401]
    C -->|yes| I{identity over 600?}
    I -->|yes| X
    I -->|no| OK
```

## Test impact

The scan grepped `src/*/tests` for the contract files, `package.json` versions, `buildApp(`, and loops of requests.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | Each contract test that compares routes with `openapi.yaml`. The 429 adds a reply, not a path | U2-core-api-limits, U3-portal-limits, U4-bff-limits, U5-receiver-limits |
| Output change | Each unit test that sends over 20 wrong credentials or 600 requests to one app. The full suite shows them | U2-core-api-limits, U3-portal-limits, U4-bff-limits, U5-receiver-limits |
| Output change | `src/partner-site/tests/system/req-605-system-site-flow.spec.ts` sends 1,000 valid deliveries. The receiver sets no request limit | U5-receiver-limits |

## Branch-point reads

Base: `origin/main` at `d9d4e78`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/rate-limit.ts | new | U1-limiter |
| src/partner-portal/src/rate-limit.ts | new | U1-limiter |
| src/partner-bff/src/rate-limit.ts | new | U1-limiter |
| src/partner-receiver/src/rate-limit.ts | new | U1-limiter |
| src/core-api/src/settings.ts | aa47c61 | U1-limiter |
| src/partner-portal/src/settings.ts | aa47c61 | U1-limiter |
| src/partner-bff/src/settings.ts | aa47c61 | U1-limiter |
| src/partner-receiver/src/settings.ts | aa47c61 | U1-limiter |
| src/core-api/tests/unit/test-req-1601-limiter.test.ts | new | U1-limiter |
| src/core-api/src/app.ts | aa47c61 | U2-core-api-limits |
| src/core-api/src/server.ts | 6f4dfb0 | U2-core-api-limits |
| src/core-api/openapi.yaml | 1d8cb4d | U2-core-api-limits |
| src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts | new | U2-core-api-limits |
| src/core-api/tests/system/req-1602-rate-limit.spec.ts | new | U2-core-api-limits |
| src/partner-portal/src/app.ts | aa47c61 | U3-portal-limits |
| src/partner-portal/src/server.ts | aa47c61 | U3-portal-limits |
| src/partner-portal/openapi.yaml | 17b9d3f | U3-portal-limits |
| src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts | new | U3-portal-limits |
| src/partner-bff/src/app.ts | aa47c61 | U4-bff-limits |
| src/partner-bff/src/server.ts | aa47c61 | U4-bff-limits |
| src/partner-bff/openapi.yaml | 8da33ca | U4-bff-limits |
| src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts | new | U4-bff-limits |
| src/partner-receiver/src/app.ts | aa47c61 | U5-receiver-limits |
| src/partner-receiver/src/server.ts | aa47c61 | U5-receiver-limits |
| src/partner-receiver/openapi.yaml | 8da33ca | U5-receiver-limits |
| src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts | new | U5-receiver-limits |
| src/core-api/component.yml | aa47c61 | U6-living-docs |
| src/core-api/package.json | 47ad832 | U6-living-docs |
| src/core-api/docs/interface-contract.md | aa47c61 | U6-living-docs |
| src/core-api/docs/scope.md | 47ad832 | U6-living-docs |
| src/core-api/docs/purpose.md | 47ad832 | U6-living-docs |
| src/core-api/docs/quirks.md | aa47c61 | U6-living-docs |
| src/core-api/docs/test-coverage.md | aa47c61 | U6-living-docs |
| src/core-api/docs/risk.md | aa47c61 | U6-living-docs |
| src/partner-portal/component.yml | aa47c61 | U6-living-docs |
| src/partner-portal/package.json | 47ad832 | U6-living-docs |
| src/partner-portal/docs/interface-contract.md | aa47c61 | U6-living-docs |
| src/partner-portal/docs/scope.md | 47ad832 | U6-living-docs |
| src/partner-portal/docs/purpose.md | 47ad832 | U6-living-docs |
| src/partner-portal/docs/quirks.md | aa47c61 | U6-living-docs |
| src/partner-portal/docs/test-coverage.md | aa47c61 | U6-living-docs |
| src/partner-portal/docs/risk.md | aa47c61 | U6-living-docs |
| src/partner-bff/component.yml | aa47c61 | U6-living-docs |
| src/partner-bff/package.json | 47ad832 | U6-living-docs |
| src/partner-bff/docs/interface-contract.md | aa47c61 | U6-living-docs |
| src/partner-bff/docs/scope.md | 47ad832 | U6-living-docs |
| src/partner-bff/docs/purpose.md | 47ad832 | U6-living-docs |
| src/partner-bff/docs/quirks.md | aa47c61 | U6-living-docs |
| src/partner-bff/docs/test-coverage.md | aa47c61 | U6-living-docs |
| src/partner-bff/docs/risk.md | aa47c61 | U6-living-docs |
| src/partner-receiver/component.yml | aa47c61 | U6-living-docs |
| src/partner-receiver/package.json | 47ad832 | U6-living-docs |
| src/partner-receiver/docs/interface-contract.md | aa47c61 | U6-living-docs |
| src/partner-receiver/docs/scope.md | 47ad832 | U6-living-docs |
| src/partner-receiver/docs/purpose.md | 47ad832 | U6-living-docs |
| src/partner-receiver/docs/quirks.md | aa47c61 | U6-living-docs |
| src/partner-receiver/docs/test-coverage.md | aa47c61 | U6-living-docs |
| src/partner-receiver/docs/risk.md | aa47c61 | U6-living-docs |
| docs/mac-run-guide.md | 49f51ab | U6-living-docs |
| docs/component-registry.md | aa47c61 | U6-living-docs |
| product.yml | aa47c61 | U6-living-docs |
| package-lock.json | 49f51ab | U6-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-limiter | none | src/core-api/src/rate-limit.ts, src/partner-portal/src/rate-limit.ts, src/partner-bff/src/rate-limit.ts, src/partner-receiver/src/rate-limit.ts, src/core-api/src/settings.ts, src/partner-portal/src/settings.ts, src/partner-bff/src/settings.ts, src/partner-receiver/src/settings.ts, src/core-api/tests/unit/test-req-1601-limiter.test.ts | 1 | The four services import it | none |
| U2-core-api-limits | U1-limiter | src/core-api/src/app.ts, src/core-api/src/server.ts, src/core-api/openapi.yaml, src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts, src/core-api/tests/system/req-1602-rate-limit.spec.ts | 2 | none | none |
| U3-portal-limits | U1-limiter | src/partner-portal/src/app.ts, src/partner-portal/src/server.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts | 2 | none | none |
| U4-bff-limits | U1-limiter | src/partner-bff/src/app.ts, src/partner-bff/src/server.ts, src/partner-bff/openapi.yaml, src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts | 2 | none | none |
| U5-receiver-limits | U1-limiter | src/partner-receiver/src/app.ts, src/partner-receiver/src/server.ts, src/partner-receiver/openapi.yaml, src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts | 2 | none | none |
| U6-living-docs | U1-limiter, U2-core-api-limits, U3-portal-limits, U4-bff-limits, U5-receiver-limits | src/core-api/component.yml, src/core-api/package.json, src/core-api/docs/interface-contract.md, src/core-api/docs/scope.md, src/core-api/docs/purpose.md, src/core-api/docs/quirks.md, src/core-api/docs/test-coverage.md, src/core-api/docs/risk.md, src/partner-portal/component.yml, src/partner-portal/package.json, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/scope.md, src/partner-portal/docs/purpose.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/test-coverage.md, src/partner-portal/docs/risk.md, src/partner-bff/component.yml, src/partner-bff/package.json, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/scope.md, src/partner-bff/docs/purpose.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, src/partner-bff/docs/risk.md, src/partner-receiver/component.yml, src/partner-receiver/package.json, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/scope.md, src/partner-receiver/docs/purpose.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/test-coverage.md, src/partner-receiver/docs/risk.md, docs/mac-run-guide.md, docs/component-registry.md, product.yml, package-lock.json | 3 | It describes the finished code | none |

The agent builds all six units in its own context, because each is small and the four services share one pattern.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | One instance of each service runs | The real limit grows with the instance count |
| A-002 | No proxy sits in front of a service | All callers share one count |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
