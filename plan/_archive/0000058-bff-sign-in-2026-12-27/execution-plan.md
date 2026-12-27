# Execution Plan - BFF sign-in and host check

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Version:** 0.16.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1701-bff-token.md](requirements/req-1701-bff-token.md) | The token check, its failure limit, and the preflight |
| [req-1702-host-allowlist.md](requirements/req-1702-host-allowlist.md) | The host allowlist and the new settings |
| [req-1703-site-sign-in.md](requirements/req-1703-site-sign-in.md) | The sign-in form, sign-out, and messages |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1701 AC-1 |
| AC-2 | REQ-1701 AC-2 |
| AC-3 | REQ-1702 AC-1 |
| AC-4 | REQ-1703 AC-1 and AC-2 |
| AC-5 | REQ-1703 AC-3, and a log check in REQ-1701 AC-1 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Security | Guess rate | At most 20 wrong tokens judged per address per minute | REQ-1701 AC-2 |
| NFR-002 | Security | Token exposure | No token in a log, a URL, a reply, or browser storage | REQ-1703 AC-3 |
| NFR-003 | Performance | Page load | The REQ-605 p95 target still holds | The existing system spec |

## API Summary

The run adds no path. `plan/current/openapi-spec.yaml` holds the bearer scheme and the 401 and 421 replies.

## Data Model Summary

The run adds no stored data. The BFF holds failure counts in memory for one window.

## Component Interactions

```mermaid
flowchart LR
    U[user] -->|pastes token| P[site page]
    P -->|preflight, then Bearer token| H{host on the allowlist?}
    H -->|no| M[421]
    H -->|yes| F{address at 20 failures?}
    F -->|yes| X[429]
    F -->|no| T{token right?}
    T -->|no, count it| N[401, form comes back]
    T -->|yes| R[receiver read]
    R --> P
```

## Test impact

The scan grepped `src/*/tests` for BFF settings, BFF routes, and `page.goto`.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | Each BFF unit test that builds an app. A shared helper now sends the token | U1-bff-sign-in |
| Public interface change | The site page harnesses in REQ-1404 and REQ-1507 now sign in first | U2-site-sign-in |
| Output change | Each system suite that starts a BFF: the site, the receiver, tracing, and end-to-end | U2-site-sign-in |
| Doc text | `test-req-507` and `test-req-606` read the Mac guide | U3-living-docs |

## Branch-point reads

Base: `origin/main` at `feccbc0`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-bff/src/sign-in.ts | new | U1-bff-sign-in |
| src/partner-bff/src/host-names.ts | new | U1-bff-sign-in |
| src/partner-bff/src/settings.ts | aa47c61 | U1-bff-sign-in |
| src/partner-bff/src/app.ts | feccbc0 | U1-bff-sign-in |
| src/partner-bff/src/server.ts | feccbc0 | U1-bff-sign-in |
| src/partner-bff/openapi.yaml | feccbc0 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1701-bff-token.test.ts | new | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1702-host-allowlist.test.ts | new | U1-bff-sign-in |
| src/partner-bff/tests/unit/support.ts | new | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts | 1d8cb4d | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts | feccbc0 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts | 17b9d3f | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts | 6f4dfb0 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | aa47c61 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts | aa47c61 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts | aa47c61 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts | feccbc0 | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-505-bff-views.test.ts | 1d8cb4d | U1-bff-sign-in |
| src/partner-bff/tests/unit/test-req-803-partner-services.test.ts | 47ad832 | U1-bff-sign-in |
| src/partner-site/public/index.html | e30a255 | U2-site-sign-in |
| src/partner-site/public/app.js | aa47c61 | U2-site-sign-in |
| src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts | aa47c61 | U2-site-sign-in |
| src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts | aa47c61 | U2-site-sign-in |
| src/partner-site/tests/system/support.ts | feccbc0 | U2-site-sign-in |
| src/partner-site/tests/system/req-602-summary-and-list.spec.ts | e30a255 | U2-site-sign-in |
| src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts | e30a255 | U2-site-sign-in |
| src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts | e30a255 | U2-site-sign-in |
| src/partner-site/tests/system/req-605-system-site-flow.spec.ts | e30a255 | U2-site-sign-in |
| src/partner-site/tests/system/req-1703-site-sign-in.spec.ts | new | U2-site-sign-in |
| src/partner-receiver/tests/system/support.ts | feccbc0 | U2-site-sign-in |
| src/partner-receiver/tests/system/req-506-system-receiver-flow.spec.ts | 6e946a1 | U2-site-sign-in |
| src/end-to-end/tests/system/support.ts | feccbc0 | U2-site-sign-in |
| src/end-to-end/tests/system/req-901-full-flow.spec.ts | 49f51ab | U2-site-sign-in |
| src/end-to-end/tests/system/req-902-edge-cases.spec.ts | 49f51ab | U2-site-sign-in |
| src/tracing/tests/system/req-805-system-trace-flow.spec.ts | feccbc0 | U2-site-sign-in |
| src/partner-bff/component.yml | feccbc0 | U3-living-docs |
| src/partner-bff/docs/README.md | 47ad832 | U3-living-docs |
| src/partner-bff/docs/interface-contract.md | feccbc0 | U3-living-docs |
| src/partner-bff/docs/scope.md | feccbc0 | U3-living-docs |
| src/partner-bff/docs/purpose.md | feccbc0 | U3-living-docs |
| src/partner-bff/docs/quirks.md | feccbc0 | U3-living-docs |
| src/partner-bff/docs/test-coverage.md | feccbc0 | U3-living-docs |
| src/partner-bff/docs/risk.md | feccbc0 | U3-living-docs |
| src/partner-site/component.yml | aa47c61 | U3-living-docs |
| src/partner-site/docs/README.md | 47ad832 | U3-living-docs |
| src/partner-site/docs/interface-contract.md | aa47c61 | U3-living-docs |
| src/partner-site/docs/scope.md | 47ad832 | U3-living-docs |
| src/partner-site/docs/purpose.md | 47ad832 | U3-living-docs |
| src/partner-site/docs/quirks.md | aa47c61 | U3-living-docs |
| src/partner-site/docs/test-coverage.md | aa47c61 | U3-living-docs |
| src/partner-site/docs/risk.md | aa47c61 | U3-living-docs |
| docs/mac-run-guide.md | 49f51ab | U3-living-docs |
| docs/api-index.md | feccbc0 | U3-living-docs |
| docs/architecture-overview.md | feccbc0 | U3-living-docs |
| docs/component-registry.md | feccbc0 | U3-living-docs |
| docs/decisions-index.md | feccbc0 | U3-living-docs |
| docs/dependency-graph.md | 49f51ab | U3-living-docs |
| docs/manifest/mac-run-guide.md.yml | 49f51ab | U3-living-docs |
| src/core-api/src/auth.ts | feccbc0 | U4-review-fixes |
| src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts | feccbc0 | U4-review-fixes |
| src/partner-portal/src/app.ts | feccbc0 | U4-review-fixes |
| src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts | feccbc0 | U4-review-fixes |
| src/partner-receiver/src/auth.ts | 6e946a1 | U4-review-fixes |
| src/partner-receiver/src/app.ts | feccbc0 | U4-review-fixes |
| src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts | feccbc0 | U4-review-fixes |
| src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts | 6e946a1 | U4-review-fixes |
| docs/adr/0045-rate-limits.md | feccbc0 | U4-review-fixes |
| src/core-api/component.yml | feccbc0 | U4-review-fixes |
| src/core-api/docs/interface-contract.md | feccbc0 | U4-review-fixes |
| src/core-api/docs/test-coverage.md | feccbc0 | U4-review-fixes |
| src/partner-portal/component.yml | feccbc0 | U4-review-fixes |
| src/partner-portal/docs/interface-contract.md | feccbc0 | U4-review-fixes |
| src/partner-portal/docs/test-coverage.md | feccbc0 | U4-review-fixes |
| src/partner-receiver/component.yml | feccbc0 | U4-review-fixes |
| src/partner-receiver/docs/interface-contract.md | feccbc0 | U4-review-fixes |
| src/partner-receiver/docs/test-coverage.md | feccbc0 | U4-review-fixes |
| product.yml | feccbc0 | U3-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-bff-sign-in | none | src/partner-bff/src/sign-in.ts, src/partner-bff/src/host-names.ts, src/partner-bff/src/settings.ts, src/partner-bff/src/app.ts, src/partner-bff/src/server.ts, src/partner-bff/openapi.yaml, src/partner-bff/tests/unit/test-req-1701-bff-token.test.ts, src/partner-bff/tests/unit/test-req-1702-host-allowlist.test.ts, src/partner-bff/tests/unit/support.ts, src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts, src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts, src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts, src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts, src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts, src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts, src/partner-bff/tests/unit/test-req-505-bff-views.test.ts, src/partner-bff/tests/unit/test-req-803-partner-services.test.ts | 1 | The site needs a BFF that takes the token | none |
| U2-site-sign-in | U1-bff-sign-in | src/partner-site/public/index.html, src/partner-site/public/app.js, src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts, src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts, src/partner-site/tests/system/support.ts, src/partner-site/tests/system/req-602-summary-and-list.spec.ts, src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts, src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts, src/partner-site/tests/system/req-605-system-site-flow.spec.ts, src/partner-site/tests/system/req-1703-site-sign-in.spec.ts, src/partner-receiver/tests/system/support.ts, src/partner-receiver/tests/system/req-506-system-receiver-flow.spec.ts, src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-901-full-flow.spec.ts, src/end-to-end/tests/system/req-902-edge-cases.spec.ts, src/tracing/tests/system/req-805-system-trace-flow.spec.ts | 2 | It drives the finished BFF | ports 3300 to 3500 and 38xx |
| U3-living-docs | U1-bff-sign-in, U2-site-sign-in | src/partner-bff/component.yml, src/partner-bff/docs/README.md, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/scope.md, src/partner-bff/docs/purpose.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, src/partner-bff/docs/risk.md, src/partner-site/component.yml, src/partner-site/docs/README.md, src/partner-site/docs/interface-contract.md, src/partner-site/docs/scope.md, src/partner-site/docs/purpose.md, src/partner-site/docs/quirks.md, src/partner-site/docs/test-coverage.md, src/partner-site/docs/risk.md, docs/mac-run-guide.md, docs/api-index.md, docs/architecture-overview.md, docs/component-registry.md, docs/decisions-index.md, product.yml, docs/dependency-graph.md, docs/manifest/mac-run-guide.md.yml | 3 | It describes the finished code | none |
| U4-review-fixes | U1-bff-sign-in, U2-site-sign-in, U3-living-docs | src/core-api/src/auth.ts, src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts, src/partner-portal/src/app.ts, src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts, src/partner-receiver/src/auth.ts, src/partner-receiver/src/app.ts, src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts, src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts, docs/adr/0045-rate-limits.md, src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/test-coverage.md | 4 | It answers the security review | none |

The agent builds all three units in its own context, because each one depends on the last.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | People at one partner may share one token | The partner needs named users |
| A-002 | The token crosses loopback only until row 18 adds TLS | A network reader could take the token |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
