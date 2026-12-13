# Execution Plan - Partner portal for endpoint registration

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-401-portal-settings-and-health.md](requirements/req-401-portal-settings-and-health.md) | Settings with clear start errors, and `GET /health` |
| [req-402-partner-onboarding.md](requirements/req-402-partner-onboarding.md) | Operators create partners and get a one-time token |
| [req-403-partner-auth.md](requirements/req-403-partner-auth.md) | Constant-time token checks and partner isolation |
| [req-404-endpoint-registration.md](requirements/req-404-endpoint-registration.md) | Endpoints with None, Bearer, API key, or Basic auth |
| [req-405-portal-page.md](requirements/req-405-portal-page.md) | One web page with a strict policy |
| [req-406-system-portal-flow.md](requirements/req-406-system-portal-flow.md) | Playwright against a real Svix server and a local receiver |
| [req-407-mac-portal-check.md](requirements/req-407-mac-portal-check.md) | The Mac guide portal section |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Endpoint registration time | p95 under 500 ms | 20 registrations in a system test (REQ-406 AC-3) |
| NFR-002 | Security | No partner token or auth secret in a log line | 0 log lines hold a token or secret | A unit test reads the log stream (REQ-403 AC-3) |
| NFR-003 | Security | No auth secret in a response body after creation | 0 response bodies hold a secret | A system test scans each body (REQ-406 AC-2) |

## API Summary

The portal serves 12 contract operations and 2 page routes from `plan/current/openapi-spec.yaml`. It calls Svix through the `svix` SDK.

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| `GET /health`, `GET /openapi.yaml` | served | Liveness and the contract | REQ-401 |
| `GET /`, `GET /app.js` | served | The page and its script | REQ-405 |
| `POST /v1/partners`, `GET /v1/partners`, `POST /v1/partners/{partnerId}/token` | served | Operator onboarding | REQ-402 |
| `GET /v1/event-types` | served | The 11 type names | REQ-404 |
| `POST /v1/endpoints`, `GET /v1/endpoints`, `GET`/`DELETE /v1/endpoints/{endpointId}` | served | Endpoint care | REQ-404 |
| `PUT /v1/endpoints/{endpointId}/auth`, `GET /v1/endpoints/{endpointId}/secret` | served | Auth change and signing secret | REQ-404 |
| Svix `POST /api/v1/app/`, `GET /api/v1/app/`, `GET`/`PATCH /api/v1/app/{app_id}/` | called | Partner applications and metadata | REQ-402, REQ-403 |
| Svix `POST`/`GET`/`DELETE /api/v1/app/{app_id}/endpoint/...`, `PATCH .../endpoint/{id}/` | called | Endpoints and their metadata | REQ-404 |
| Svix `PUT /api/v1/app/{app_id}/endpoint/{id}/headers/`, `GET .../secret/` | called | Auth headers and signing secret | REQ-404 |

## Data Model Summary

The portal owns partner applications and endpoints in Svix (ADR-0017). `src/partner-portal/docs/data-contract.md` records them.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Partner application | partner-portal, stored in Svix | `id`, `name`, `metadata.kind`, `metadata.tokenSha256` | One per partner |
| Endpoint | partner-portal, stored in Svix | `id`, `url`, `filterTypes`, `metadata.authType`, `metadata.headerName`, `metadata.username` | Many per partner application |
| Endpoint headers | partner-portal, stored in Svix | the auth header and its value | One set per endpoint |

## Component Interactions

```mermaid
flowchart LR
    O[Operator] -->|operator token| P[partner-portal]
    B[Partner browser] -->|partner token| P
    AE[api-events] -.->|EVENT_TYPES| P
    P -->|applications, endpoints, headers| S[Svix server]
    D[webhook-dispatcher] -->|one message per application| S
    S -->|signed delivery with auth header| R[Partner receiver]
```

## Pass signal paths

Skipped. No requirement judges another component by its exit code.

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | none found. No existing route, signature, or event changes | U2-portal-core |
| Schema or data shape change | none found. No existing fixture or data contract changes | U2-portal-core |
| Output change | none found. No existing component prints new lines | U2-portal-core |
| New test file | none found. `src/partner-portal/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-portal-scaffold |
| New test file | none found. `src/partner-portal/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace | U4-system-tests |
| Workflow job or step edit | none found for `ci.yml` or `build-and-test` in the test folders. Svix moves from a service container to a host-network step. The dispatcher system tests use it unchanged | U4-system-tests |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-portal/package.json | new | U1-portal-scaffold |
| src/partner-portal/tsconfig.json | new | U1-portal-scaffold |
| src/partner-portal/vitest.config.ts | new | U1-portal-scaffold |
| src/partner-portal/openapi.yaml | new | U1-portal-scaffold |
| package-lock.json | 67185f2 | U1-portal-scaffold |
| src/partner-portal/src/ | new | U2-portal-core |
| src/partner-portal/tests/unit/ | new | U2-portal-core |
| src/partner-portal/public/ | new | U3-portal-page |
| src/partner-portal/playwright.config.ts | new | U4-system-tests |
| src/partner-portal/tests/system/ | new | U4-system-tests |
| .github/workflows/ci.yml | 67185f2 | U4-system-tests |
| src/partner-portal/component.yml | new | U5-living-docs |
| src/partner-portal/docs/ | new | U5-living-docs |
| src/README.md | 883e3bc | U5-living-docs |
| docs/mac-run-guide.md | 67185f2 | U5-living-docs |
| docs/manifest/mac-run-guide.md.yml | 67185f2 | U5-living-docs |
| docs/api-index.md | 67185f2 | U5-living-docs |
| docs/architecture-overview.md | 67185f2 | U5-living-docs |
| docs/component-registry.md | 67185f2 | U5-living-docs |
| docs/dependency-graph.md | 67185f2 | U5-living-docs |
| product.yml | 67185f2 | U5-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-portal-scaffold | none | src/partner-portal/package.json, src/partner-portal/tsconfig.json, src/partner-portal/vitest.config.ts, src/partner-portal/openapi.yaml, package-lock.json | 1 | U2 needs the workspace and the contract | package-lock.json |
| U2-portal-core | U1-portal-scaffold | src/partner-portal/src/, src/partner-portal/tests/unit/ | 2 | U3 to U5 need the routes and the Svix wrapper | none |
| U3-portal-page | U2-portal-core | src/partner-portal/public/ | 3 | U4 drives the page in a browser test | none |
| U4-system-tests | U3-portal-page | src/partner-portal/playwright.config.ts, src/partner-portal/tests/system/, .github/workflows/ci.yml | 4 | none | port:3200, port:4999, port:8071 |
| U5-living-docs | U3-portal-page | src/partner-portal/component.yml, src/partner-portal/docs/, src/README.md, docs/mac-run-guide.md, docs/manifest/mac-run-guide.md.yml, docs/api-index.md, docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 4 | none | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix masks custom key headers on read, as it masks `X-Api-Key` | Only the Svix API would show them. The portal never reads them back |
| A-002 | Svix sends stored headers with each delivery | REQ-406 AC-1 fails. A P0 probe showed a Basic header arrive |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
