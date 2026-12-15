# Execution Plan - Partner site

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-601-site-settings-and-headers.md](requirements/req-601-site-settings-and-headers.md) | `SITE_BFF_URL` with a clear start error, `GET /health`, the page policy, `nosniff`, and `GET /config.json` |
| [req-602-summary-and-list.md](requirements/req-602-summary-and-list.md) | The summary, the newest-first list, and the refresh control |
| [req-603-filter-paging-detail.md](requirements/req-603-filter-paging-detail.md) | The type filter, the older page through the cursor, and the detail |
| [req-604-empty-and-error-states.md](requirements/req-604-empty-and-error-states.md) | The loading, empty, and error messages, with no stale rows |
| [req-605-system-site-flow.md](requirements/req-605-system-site-flow.md) | Playwright in Chromium against a real receiver and BFF, markup as text, and the page load target |
| [req-606-mac-site-check.md](requirements/req-606-mac-site-check.md) | The Mac guide site section and its guide test |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-601 AC-1 and AC-2 |
| AC-2 | REQ-601 AC-3 |
| AC-3 | REQ-602 AC-1 and AC-2 |
| AC-4 | REQ-603 AC-1 to AC-3 |
| AC-5 | REQ-604 AC-1 and AC-2 |
| AC-6 | REQ-605 AC-2 |
| AC-7 | REQ-605 AC-1, and the REQ-602 to REQ-604 specs |
| AC-8 | REQ-605 AC-3 |
| AC-9 | REQ-606 AC-1 and AC-2 |

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-601 | Vitest | `src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts` |
| REQ-602 | Playwright | `src/partner-site/tests/system/req-602-summary-and-list.spec.ts` |
| REQ-603 | Playwright | `src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts` |
| REQ-604 | Playwright | `src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts` |
| REQ-605 | Playwright | `src/partner-site/tests/system/req-605-system-site-flow.spec.ts` |
| REQ-606 | Vitest | `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts` |

The page logic runs in a browser, and the unit suite covers the server only. So REQ-602 to REQ-604 take Playwright system tests.

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Page load time | p95 under 1 s from navigation to 20 rendered rows | 20 Chromium loads with 1000 events stored (REQ-605 AC-3) |
| NFR-002 | Security | No script runs from event data | 0 elements or script runs from a markup payload | A Playwright test with markup in a `customer.created` name (REQ-605 AC-2) |
| NFR-003 | Security | No token or secret reaches the page | 0 site replies hold one, and 0 page requests to the BFF carry `authorization` or `cookie` | A Playwright scan of every site reply and BFF request (REQ-605 AC-1) |
| NFR-004 | Security | Page policy and `nosniff` | Every page and script reply carries the page policy. Every reply carries `nosniff` | A unit test over each route (REQ-601 AC-3) |
| NFR-005 | Cost | BFF calls per page load | One summary call and one list call | The REQ-605 spec counts the BFF requests of one load (REQ-605 AC-1) |

## API Summary

The site serves 5 contract operations from `plan/current/openapi-spec.yaml`. U1 copies it to `src/partner-site/openapi.yaml`. The page calls the BFF across origins (ADR-0024). The BFF contract does not change.

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| Site `GET /health`, `GET /openapi.yaml` | served | Liveness and the contract | REQ-601 |
| Site `GET /`, `GET /app.js` | served, called by a browser | The page and its script, with the page policy | REQ-601 |
| Site `GET /config.json` | served, called by the page | The BFF origin and the 11 event types | REQ-601 |
| BFF `GET /v1/summary` | called by the page | The total, counts per type, and `lastReceivedAt` | REQ-602 |
| BFF `GET /v1/webhooks` | called by the page | Webhook views with `limit`, `cursor`, and `eventType` | REQ-602, REQ-603 |
| BFF `GET /v1/webhooks/{id}` | called by the page | One webhook view for the detail | REQ-603 |
| Receiver `POST /webhooks` | called by the system tests | Signed deliveries that fill the store | REQ-605 |
| Portal `POST /v1/partners`, `POST /v1/endpoints`, `GET /v1/endpoints/{endpointId}/secret` | called by the Mac guide | A partner, its Bearer endpoint, and its secret | REQ-606 |
| Svix `POST /api/v1/app/{app_id}/msg/` | called by the Mac guide | One test message | REQ-606 |

## Data Model Summary

`partner-site` owns no data, so it needs no data contract. The page keeps no data between loads. `partner-receiver` owns the events (ADR-0021).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Site config | partner-site, derived at start | `bffUrl`, `eventTypes` | One per site process |
| Webhook view | partner-bff, derived per call | the stored event plus `resource`, `action`, `subjectId` | The page shows one row per view |
| Summary | partner-bff, derived per call | `total`, `byEventType`, `lastReceivedAt` | One per page load or refresh |

## Component Interactions

```mermaid
flowchart LR
    Br[Browser page] -->|GET /, /app.js, /config.json| Site[partner-site]
    Site -.->|imports EVENT_TYPES| AE[api-events]
    Br -->|CORS GET, no credentials| B[partner-bff]
    B -->|read token| R[partner-receiver]
    T[System tests] -->|signed deliveries| R
```

## Pass signal paths

Skipped. No requirement judges another component by its exit code.

## Test impact

The scan grepped `src/*/tests` for `partner-site`, `3500`, `SITE_BFF_URL`, `BFF_ALLOWED_ORIGIN`, `mac-run-guide`, `ci.yml`, `build-and-test`, `package-lock`, `product.yml`, and each living doc name. `BFF_ALLOWED_ORIGIN` matches `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts`, but the run changes no BFF code. No schema change, path move, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | none found. The new service adds routes. No existing route, signature, or event changes | U2-site-core |
| Output change | `src/partner-portal/tests/unit/test-req-407-mac-portal-check.test.ts` reads `docs/mac-run-guide.md`. It cuts the portal section at the next level-2 heading | U4-living-docs |
| Output change | `src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts` reads `docs/mac-run-guide.md`. It cuts the receiver section at the next level-2 heading, so the site section needs its own level-2 heading after it | U4-living-docs |
| New test file | none found. `src/partner-site/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-scaffold |
| New test file | none found. `src/partner-site/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace | U3-system-tests |
| Workflow job or step edit | none found for `ci.yml` or `build-and-test` in the test folders. The site specs need no Svix server, and CI already installs Chromium | U3-system-tests |

## Branch-point reads

Base: `origin/main` at `6e946a1`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-site/package.json | new | U1-scaffold |
| src/partner-site/tsconfig.json | new | U1-scaffold |
| src/partner-site/vitest.config.ts | new | U1-scaffold |
| src/partner-site/openapi.yaml | new | U1-scaffold |
| src/partner-site/tests/unit/test-u1-scaffold.test.ts | new | U1-scaffold |
| package-lock.json | 6e946a1 | U1-scaffold |
| src/partner-site/src/settings.ts | new | U2-site-core |
| src/partner-site/src/app.ts | new | U2-site-core |
| src/partner-site/src/server.ts | new | U2-site-core |
| src/partner-site/public/index.html | new | U2-site-core |
| src/partner-site/public/app.js | new | U2-site-core |
| src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts | new | U2-site-core |
| src/partner-site/playwright.config.ts | new | U3-system-tests |
| src/partner-site/tests/system/support.ts | new | U3-system-tests |
| src/partner-site/tests/system/req-602-summary-and-list.spec.ts | new | U3-system-tests |
| src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts | new | U3-system-tests |
| src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts | new | U3-system-tests |
| src/partner-site/tests/system/req-605-system-site-flow.spec.ts | new | U3-system-tests |
| .github/workflows/ci.yml | 8b6018b | U3-system-tests |
| src/partner-site/component.yml | new | U4-living-docs |
| src/partner-site/docs/README.md | new | U4-living-docs |
| src/partner-site/docs/purpose.md | new | U4-living-docs |
| src/partner-site/docs/scope.md | new | U4-living-docs |
| src/partner-site/docs/interface-contract.md | new | U4-living-docs |
| src/partner-site/docs/dependencies.md | new | U4-living-docs |
| src/partner-site/docs/risk.md | new | U4-living-docs |
| src/partner-site/docs/quirks.md | new | U4-living-docs |
| src/partner-site/docs/test-coverage.md | new | U4-living-docs |
| src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts | new | U4-living-docs |
| src/README.md | 6e946a1 | U4-living-docs |
| docs/mac-run-guide.md | 6e946a1 | U4-living-docs |
| docs/manifest/mac-run-guide.md.yml | 6e946a1 | U4-living-docs |
| docs/api-index.md | 6e946a1 | U4-living-docs |
| docs/architecture-overview.md | 6e946a1 | U4-living-docs |
| docs/component-registry.md | 6e946a1 | U4-living-docs |
| docs/dependency-graph.md | 6e946a1 | U4-living-docs |
| product.yml | 6e946a1 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-scaffold | none | src/partner-site/package.json, src/partner-site/tsconfig.json, src/partner-site/vitest.config.ts, src/partner-site/openapi.yaml, src/partner-site/tests/unit/test-u1-scaffold.test.ts, package-lock.json | 1 | U2 needs the workspace, its dependencies, and the contract | package-lock.json |
| U2-site-core | U1-scaffold | src/partner-site/src/settings.ts, src/partner-site/src/app.ts, src/partner-site/src/server.ts, src/partner-site/public/index.html, src/partner-site/public/app.js, src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts | 2 | U3 drives the page that U2 writes, and U4 documents its routes and settings | none |
| U3-system-tests | U2-site-core | src/partner-site/playwright.config.ts, src/partner-site/tests/system/support.ts, src/partner-site/tests/system/req-602-summary-and-list.spec.ts, src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts, src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts, src/partner-site/tests/system/req-605-system-site-flow.spec.ts, .github/workflows/ci.yml | 3 | none | port:3300, port:3400, port:3500 |
| U4-living-docs | U2-site-core | src/partner-site/component.yml, src/partner-site/docs/README.md, src/partner-site/docs/purpose.md, src/partner-site/docs/scope.md, src/partner-site/docs/interface-contract.md, src/partner-site/docs/dependencies.md, src/partner-site/docs/risk.md, src/partner-site/docs/quirks.md, src/partner-site/docs/test-coverage.md, src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts, src/README.md, docs/mac-run-guide.md, docs/manifest/mac-run-guide.md.yml, docs/api-index.md, docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 3 | none | none |

## Unit notes

- U1: the workspace depends on `fastify` 5.12.8 and `@svix-webhooks-experiment/api-events` 0.1.0, with `yaml` 2.9.1 for the scaffold test. Each already sits in the lock file. The run adds no new package.
- U2: `public/app.js` names its browser globals in a `/* global */` comment, as the portal script does. `eslint.config.mjs` needs no change.
- U3: the specs sign deliveries with `node:crypto` in the Svix `v1` scheme, so the workspace needs no `svix` package.
- U4: `docs/mac-run-guide.md` gains a fifth check section. If `docs-check` flags its word limit, U4 raises the limit in its manifest and records the reason there.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Chromium applies `connect-src` to a cross-origin `fetch` | The page policy needs another rule. ADR-0024 records the change |
| A-002 | The BFF list and summary replies hold all that the page shows | The BFF contract needs a change, which the brief rules out for this row |
| A-003 | The `npm run test:system` step in `ci.yml` runs the new specs with no new step | U3 adds a step to `ci.yml` and records the change |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
