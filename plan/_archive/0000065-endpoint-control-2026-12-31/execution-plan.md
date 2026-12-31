# Execution Plan - Endpoint control

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Version:** 0.23.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2401-change-endpoint.md](requirements/req-2401-change-endpoint.md) | A partner changes the URL, description, event types, and auth of an endpoint |
| [req-2402-rotate-secret.md](requirements/req-2402-rotate-secret.md) | A partner gets a new signing secret, with 24 hours of overlap |
| [req-2403-turn-on.md](requirements/req-2403-turn-on.md) | A partner turns a disabled endpoint back on |
| [req-2404-portal-page.md](requirements/req-2404-portal-page.md) | The portal page does all three and shows the signing secret |
| [req-2405-no-lost-event.md](requirements/req-2405-no-lost-event.md) | On the whole system, a rotation and a move lose no event |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2401 AC-1, AC-2 |
| AC-2 | REQ-2401 AC-3 |
| AC-3 | REQ-2402 AC-1, AC-2 |
| AC-4 | REQ-2403 AC-1, AC-2, AC-3 |
| AC-5 | REQ-2404 AC-1, AC-2, AC-3 |
| AC-6 | REQ-2405 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Changes to an endpoint of another partner | 0 | REQ-2401 AC-2, REQ-2402 AC-2, REQ-2403 AC-3 |
| NFR-002 | Reliability | Deliveries that a receiver with the old secret refuses after a rotation | 0 | REQ-2405 AC-1 |

## API Summary

`partner-portal` gains `PATCH /v1/endpoints/{endpointId}`, `POST .../enable`, and `POST .../secret/rotate`. `plan/current/openapi-spec.yaml` records them.

## Data Model Summary

No stored data changes shape. Svix owns each endpoint, header, and secret.

## Component Interactions

```mermaid
flowchart LR
    P[Partner on the page] --> C[Change]
    P --> R[Rotate]
    P --> E[Turn on]
    C --> H{new URL and stored auth?}
    H -->|no auth sent| X[400]
    H -->|auth sent| W[Write headers, then the URL]
    R --> S[Both secrets sign for 24 hours]
    E --> K[Check URL and auth header]
```

## Test impact

The scan grepped the test folders for the portal contract, the route list, the fake Svix, and the disabled mark.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `tests/unit/fake-svix.ts` must hold the three port operations | U1-control-api |
| Public interface change | `tests/unit/portal-support.ts` must send `PATCH` | U1-control-api |
| Output change | `tests/unit/test-req-1302-portal-svix-consistency.test.ts` pins the contract version | U1-control-api |
| Output change | `tests/unit/test-req-2104-disabled-mark.test.ts` pins the old mark text | U2-page |

## Branch-point reads

Base: `origin/main` at `1d9c847`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-portal/src/auth-options.ts | b119558 | U1-control-api |
| src/partner-portal/src/svix-port.ts | 1d9c847 | U1-control-api |
| src/partner-portal/src/svix-api.ts | 1d9c847 | U1-control-api |
| src/partner-portal/src/app.ts | 1d9c847 | U1-control-api |
| src/partner-portal/src/endpoint-lock.ts | new | U1-control-api |
| src/partner-portal/openapi.yaml | 1d9c847 | U1-control-api |
| src/partner-portal/tests/unit/fake-svix.ts | 1d9c847 | U1-control-api |
| src/partner-portal/tests/unit/portal-support.ts | b119558 | U1-control-api |
| src/partner-portal/tests/unit/test-req-2401-endpoint-control.test.ts | new | U1-control-api |
| src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts | 1d9c847 | U1-control-api |
| src/partner-portal/tests/system/req-2401-endpoint-control.spec.ts | new | U1-control-api |
| src/partner-portal/public/index.html | 1d9c847 | U2-page |
| src/partner-portal/public/app.js | 1d9c847 | U2-page |
| src/partner-portal/tests/unit/test-req-2104-disabled-mark.test.ts | b119558 | U2-page |
| src/partner-portal/tests/system/req-2404-control-page.spec.ts | new | U2-page |
| src/end-to-end/tests/system/req-2405-no-lost-event.spec.ts | new | U3-whole-system |
| src/partner-portal/component.yml | 1d9c847 | U4-living-docs |
| src/partner-portal/docs/interface-contract.md | 1d9c847 | U4-living-docs |
| src/partner-portal/docs/quirks.md | 1d9c847 | U4-living-docs |
| src/partner-portal/docs/risk.md | 1d9c847 | U4-living-docs |
| src/partner-portal/docs/scope.md | feccbc0 | U4-living-docs |
| src/partner-portal/docs/test-coverage.md | 1d9c847 | U4-living-docs |
| src/end-to-end/docs/test-coverage.md | 1d9c847 | U4-living-docs |
| src/end-to-end/component.yml | 1d9c847 | U4-living-docs |
| docs/mac-run-guide.md | 1d9c847 | U4-living-docs |
| docs/architecture-overview.md | 1d9c847 | U4-living-docs |
| docs/api-index.md | 1d9c847 | U4-living-docs |
| docs/decisions-index.md | 1d9c847 | U4-living-docs |
| docs/component-registry.md | 1d9c847 | U4-living-docs |
| product.yml | 1d9c847 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-control-api | none | src/partner-portal/src/auth-options.ts, src/partner-portal/src/svix-port.ts, src/partner-portal/src/svix-api.ts, src/partner-portal/src/app.ts, src/partner-portal/src/endpoint-lock.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/fake-svix.ts, src/partner-portal/tests/unit/portal-support.ts, src/partner-portal/tests/unit/test-req-2401-endpoint-control.test.ts, src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts, src/partner-portal/tests/system/req-2401-endpoint-control.spec.ts | 1 | The page and the proof call its routes | Svix |
| U2-page | U1-control-api | src/partner-portal/public/index.html, src/partner-portal/public/app.js, src/partner-portal/tests/unit/test-req-2104-disabled-mark.test.ts, src/partner-portal/tests/system/req-2404-control-page.spec.ts | 2 | The proof uses the same Svix server | Svix |
| U3-whole-system | U1-control-api, U2-page | src/end-to-end/tests/system/req-2405-no-lost-event.spec.ts | 3 | It drives the finished page | Svix |
| U4-living-docs | U1-control-api, U2-page, U3-whole-system | src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/scope.md, src/partner-portal/docs/test-coverage.md, src/end-to-end/docs/test-coverage.md, src/end-to-end/component.yml, docs/mac-run-guide.md, docs/architecture-overview.md, docs/api-index.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix signs with the old key for 24 hours after a rotation | A slow partner refuses deliveries |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
