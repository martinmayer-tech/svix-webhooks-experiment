# Execution Plan - Portal endpoint safety

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Version:** 0.20.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2101-public-hosts.md](requirements/req-2101-public-hosts.md) | The portal refuses a host with any private address, or with none |
| [req-2102-clean-input.md](requirements/req-2102-clean-input.md) | Text and header names that Svix refuses get 400 |
| [req-2103-safe-reissue.md](requirements/req-2103-safe-reissue.md) | A failed reissue never leaves a partner without a token that works |
| [req-2104-disabled-mark.md](requirements/req-2104-disabled-mark.md) | Each endpoint view says whether the endpoint is disabled |
| [req-2105-bounded-undo.md](requirements/req-2105-bounded-undo.md) | The portal holds at most 500 open undos |
| [req-2106-safe-replies.md](requirements/req-2106-safe-replies.md) | No cache keeps a secret, and the page policy has no gap |
| [req-2107-quiet-logs.md](requirements/req-2107-quiet-logs.md) | Request lines hold the route template, and each odd router error gets a line |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2101 AC-1, AC-2, AC-3 |
| AC-2 | REQ-2103 AC-1, AC-2, AC-3 |
| AC-3 | REQ-2104 AC-1, AC-2 |
| AC-4 | REQ-2105 AC-1 |
| AC-5 | REQ-2106 AC-1, AC-2, REQ-2107 AC-1, AC-2 |
| AC-6 | REQ-2102 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Host lookup time | at most 3 s | REQ-2101 AC-2 |
| NFR-002 | Reliability | Open undos | at most 500 | REQ-2105 AC-1 |

## API Summary

The reissue reply gains `oldTokenRevoked`, and the endpoint view gains `disabled`. `plan/current/openapi-spec.yaml` records both.

## Data Model Summary

The metadata of a partner application gains the optional key `stagedTokenSha256`. No existing key changes.

## Component Interactions

```mermaid
flowchart LR
    P[Partner sends a URL] --> T{text names a private host?}
    T -->|yes| R[400]
    T -->|no| D[DNS A and AAAA] --> A{every address public?}
    A -->|no, or no answer| R
    A -->|yes| S[Svix creates the endpoint]
```

## Test impact

The scan grepped the test folders for `PORTAL_ALLOW_HTTP`, `allowHttp`, `buildApp`, and the endpoint view.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | Each portal unit test that calls `buildApp` with a host name | U1-public-hosts |
| Public interface change | `test-req-401` compares the whole settings object | U1-public-hosts |
| Public interface change | `test-req-404` compares the whole endpoint view | U2-tokens-and-views |
| Public interface change | `test-req-402` compares the reissue reply | U2-tokens-and-views |
| Public interface change | Four system set-ups start the portal with `PORTAL_ALLOW_HTTP` | U1-public-hosts |

## Branch-point reads

Base: `origin/main` at `21bdd31`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-portal/src/host-lookup.ts | new | U1-public-hosts |
| src/partner-portal/src/private-hosts.ts | 8da33ca | U1-public-hosts |
| src/partner-portal/src/auth-options.ts | 17b9d3f | U1-public-hosts |
| src/partner-portal/src/settings.ts | 05bf65f | U1-public-hosts |
| src/partner-portal/src/server.ts | 05bf65f | U1-public-hosts |
| src/partner-portal/src/app.ts | 05bf65f | U1-public-hosts |
| src/partner-portal/openapi.yaml | feccbc0 | U1-public-hosts |
| src/partner-portal/playwright.config.ts | 21bdd31 | U1-public-hosts |
| src/partner-receiver/playwright.config.ts | 21bdd31 | U1-public-hosts |
| src/tracing/tests/system/req-805-system-trace-flow.spec.ts | 0fb2c88 | U1-public-hosts |
| src/end-to-end/tests/system/support.ts | 0fb2c88 | U1-public-hosts |
| src/partner-portal/tests/unit/test-req-2101-public-hosts.test.ts | new | U1-public-hosts |
| src/partner-portal/tests/unit/test-req-2102-clean-input.test.ts | new | U1-public-hosts |
| src/partner-portal/src/tokens.ts | 8b6018b | U2-tokens-and-views |
| src/partner-portal/src/svix-api.ts | 05bf65f | U2-tokens-and-views |
| src/partner-portal/src/svix-port.ts | aa47c61 | U2-tokens-and-views |
| src/partner-portal/src/undo.ts | aa47c61 | U2-tokens-and-views |
| src/partner-portal/public/app.js | 8b6018b | U2-tokens-and-views |
| src/partner-portal/tests/unit/fake-svix.ts | aa47c61 | U2-tokens-and-views |
| src/partner-portal/docs/migrations/proposed-staged-token-hash.md | new | U2-tokens-and-views |
| src/partner-portal/tests/unit/test-req-2103-safe-reissue.test.ts | new | U2-tokens-and-views |
| src/partner-portal/tests/unit/test-req-2104-disabled-mark.test.ts | new | U2-tokens-and-views |
| src/partner-portal/tests/unit/test-req-2105-bounded-undo.test.ts | new | U2-tokens-and-views |
| src/partner-portal/tests/unit/test-req-2106-safe-replies.test.ts | new | U2-tokens-and-views |
| src/partner-bff/src/app.ts | 05bf65f | U3-quiet-logs |
| src/webhook-dispatcher/src/app.ts | 05bf65f | U3-quiet-logs |
| src/partner-portal/tests/unit/test-req-2107-quiet-logs.test.ts | new | U3-quiet-logs |
| src/partner-bff/tests/unit/test-req-2107-quiet-logs.test.ts | new | U3-quiet-logs |
| src/webhook-dispatcher/tests/unit/test-req-2107-quiet-logs.test.ts | new | U3-quiet-logs |
| src/partner-portal/component.yml | 05bf65f | U4-living-docs |
| src/partner-portal/docs/interface-contract.md | 05bf65f | U4-living-docs |
| src/partner-portal/docs/quirks.md | 05bf65f | U4-living-docs |
| src/partner-portal/docs/risk.md | 05bf65f | U4-living-docs |
| src/partner-portal/docs/test-coverage.md | 05bf65f | U4-living-docs |
| src/partner-portal/docs/README.md | 47ad832 | U4-living-docs |
| src/partner-bff/component.yml | 05bf65f | U4-living-docs |
| src/partner-bff/docs/quirks.md | 05bf65f | U4-living-docs |
| src/webhook-dispatcher/component.yml | 21bdd31 | U4-living-docs |
| src/webhook-dispatcher/docs/quirks.md | 21bdd31 | U4-living-docs |
| src/end-to-end/docs/interface-contract.md | 49f51ab | U4-living-docs |
| docs/mac-run-guide.md | 0fb2c88 | U4-living-docs |
| docs/architecture-overview.md | 21bdd31 | U4-living-docs |
| docs/decisions-index.md | 21bdd31 | U4-living-docs |
| docs/component-registry.md | 21bdd31 | U4-living-docs |
| product.yml | 21bdd31 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-public-hosts | none | src/partner-portal/src/host-lookup.ts, src/partner-portal/src/private-hosts.ts, src/partner-portal/src/auth-options.ts, src/partner-portal/src/settings.ts, src/partner-portal/src/server.ts, src/partner-portal/src/app.ts, src/partner-portal/openapi.yaml, src/partner-portal/playwright.config.ts, src/partner-receiver/playwright.config.ts, src/tracing/tests/system/req-805-system-trace-flow.spec.ts, src/end-to-end/tests/system/support.ts, src/partner-portal/tests/unit/test-req-2101-public-hosts.test.ts, src/partner-portal/tests/unit/test-req-2102-clean-input.test.ts | 1 | The next unit writes `app.ts` too | none |
| U2-tokens-and-views | U1-public-hosts | src/partner-portal/src/app.ts, src/partner-portal/src/tokens.ts, src/partner-portal/src/svix-api.ts, src/partner-portal/src/svix-port.ts, src/partner-portal/src/undo.ts, src/partner-portal/public/app.js, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/fake-svix.ts, src/partner-portal/docs/migrations/proposed-staged-token-hash.md, src/partner-portal/tests/unit/test-req-2103-safe-reissue.test.ts, src/partner-portal/tests/unit/test-req-2104-disabled-mark.test.ts, src/partner-portal/tests/unit/test-req-2105-bounded-undo.test.ts, src/partner-portal/tests/unit/test-req-2106-safe-replies.test.ts | 2 | The next unit writes `app.ts` too | none |
| U3-quiet-logs | U2-tokens-and-views | src/partner-portal/src/app.ts, src/partner-bff/src/app.ts, src/webhook-dispatcher/src/app.ts, src/partner-portal/tests/unit/test-req-2107-quiet-logs.test.ts, src/partner-bff/tests/unit/test-req-2107-quiet-logs.test.ts, src/webhook-dispatcher/tests/unit/test-req-2107-quiet-logs.test.ts | 3 | It shares `app.ts` with the first two | none |
| U4-living-docs | U1-public-hosts, U2-tokens-and-views, U3-quiet-logs | src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-portal/docs/README.md, src/partner-bff/component.yml, src/partner-bff/docs/quirks.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/quirks.md, src/end-to-end/docs/interface-contract.md, docs/mac-run-guide.md, docs/architecture-overview.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because the first three share one file.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The portal can reach a DNS server that knows public names | Each registration gets 400 |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
