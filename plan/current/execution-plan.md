# Execution Plan - Walking skeleton with products CRUD

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Version:** 0.1.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-001-products-crud.md](requirements/req-001-products-crud.md) | Create, read, update, and delete one product |
| [req-002-list-pagination.md](requirements/req-002-list-pagination.md) | List products with offset pagination |
| [req-003-validation-errors.md](requirements/req-003-validation-errors.md) | One error envelope for every failure |
| [req-004-api-key-auth.md](requirements/req-004-api-key-auth.md) | Reject calls without a valid API key |
| [req-005-contract-parity.md](requirements/req-005-contract-parity.md) | Serve the contract and keep routes in step |
| [req-006-ci-job.md](requirements/req-006-ci-job.md) | Run every check on every PR |
| [req-007-mac-run-guide.md](requirements/req-007-mac-run-guide.md) | List the checks that only the Mac can run |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Read one product | p95 under 100 ms | 200 sequential `GET /api/v1/products/{id}` calls in a system test |
| NFR-002 | Security | Auth on every `/api/v1/` route | 100% of `/api/v1/` operations return 401 with no key | System test loops over every contract operation |

## API Summary

The full contract is in `openapi-spec.yaml`.

| Method | Path | Description | Feature |
|--------|------|-------------|---------|
| GET | /health | Liveness, public | REQ-004 |
| GET | /openapi.yaml | The contract, public | REQ-005 |
| GET | /api/v1/products | List a page of products | REQ-002 |
| POST | /api/v1/products | Create a product | REQ-001 |
| GET | /api/v1/products/{id} | Read a product | REQ-001 |
| PATCH | /api/v1/products/{id} | Update a product | REQ-001 |
| DELETE | /api/v1/products/{id} | Delete a product | REQ-001 |

## Data Model Summary

The full shape is in `src/core-api/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Product | core-api | id, name, sku, price, createdAt, updatedAt | none |

## Component Interactions

```mermaid
flowchart LR
    P[Partner client] -->|REST with x-api-key| C[core-api]
    C -->|reads| S[(In-memory store)]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| New test file | none found. Vitest picks up `tests/unit/**/*.test.ts` through `src/core-api/vitest.config.ts` | U2-core-api |
| New test file | none found. Playwright picks up `tests/system/**/*.spec.ts` through `src/core-api/playwright.config.ts` | U3-system-tests |
| Workflow job or step edit | none found. No test names `ci.yml` or `build-and-test` | U4-ci |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| package.json | new | U1-workspace |
| package-lock.json | new | U1-workspace |
| tsconfig.base.json | new | U1-workspace |
| eslint.config.mjs | new | U1-workspace |
| .gitignore | 883e3bc | U1-workspace |
| product.yml | new | U1-workspace |
| src/core-api/package.json | new | U1-workspace |
| src/core-api/openapi.yaml | new | U2-core-api |
| src/core-api/src/ | new | U2-core-api |
| src/core-api/tests/unit/ | new | U2-core-api |
| src/core-api/tests/system/ | new | U3-system-tests |
| .github/workflows/ci.yml | new | U4-ci |
| docs/mac-run-guide.md | new | U5-living-docs |
| docs/manifest/mac-run-guide.yml | new | U5-living-docs |
| docs/manifest/README.md | 3d78ccc local | U5-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-workspace | none | package.json, package-lock.json, tsconfig.base.json, eslint.config.mjs, .gitignore, product.yml, src/core-api/package.json, src/core-api/tsconfig.json | 1 | Every other unit needs the installed workspace | package-lock.json |
| U2-core-api | U1-workspace | src/core-api/openapi.yaml, src/core-api/src/, src/core-api/tests/unit/, src/core-api/vitest.config.ts | 2 | none | none |
| U4-ci | U1-workspace | .github/workflows/ci.yml | 2 | none | none |
| U5-living-docs | U1-workspace | docs/mac-run-guide.md, docs/manifest/mac-run-guide.yml, docs/manifest/README.md, src/core-api/docs/quirks.md, src/core-api/README.md | 2 | none | none |
| U3-system-tests | U2-core-api | src/core-api/tests/system/, src/core-api/playwright.config.ts | 3 | The system tests need the running service from U2 | port:3000 |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | `@playwright/test` 1.63.0 matches the installed browser build | Browser tests in later rows need `executablePath` |
| A-002 | Partners accept offset pagination for this proof | A later row moves to cursor pagination |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
