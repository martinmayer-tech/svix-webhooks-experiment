# Execution Plan - Platform skeleton and local stack

> Every requirement must be traceable to a user story or acceptance criterion.

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Version:** 0.1.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-001-workspace-toolchain.md](requirements/req-001-workspace-toolchain.md) | npm workspace with lint, type check, and Vitest |
| [req-002-product-manifest.md](requirements/req-002-product-manifest.md) | `product.yml` with the product id and components |
| [req-003-local-stack.md](requirements/req-003-local-stack.md) | Compose stack with health checks and `.env` setup |
| [req-004-telemetry-bootstrap.md](requirements/req-004-telemetry-bootstrap.md) | Shared logger and tracing bootstrap |
| [req-005-ci-workflow.md](requirements/req-005-ci-workflow.md) | GitHub Actions jobs `check` and `stack` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Stack start once images are present | Every service healthy within 120 seconds | `docker compose up --wait --wait-timeout 120` exits 0, local and CI |
| NFR-002 | Security | No committed secret | Zero secret values in tracked files | `.env` git-ignored, `.env.example` holds an empty `SVIX_JWT_SECRET` |

## API Summary

No HTTP API in this step, so the plan holds no OpenAPI specification.

## Data Model Summary

No project component owns data in this step. The Svix server owns its `svix` database and its Redis keys (ADR-0002).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| none | none | none | none |

## Component Interactions

```mermaid
flowchart LR
    S[service using platform-telemetry] -->|OTLP HTTP| J[jaeger]
    X[svix] -->|SQL| P[postgres]
    X -->|queue and cache| R[redis]
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Backlog entry id 0000003 | none found. The pack suites that name `0000003` use it as a fixture id, not this entry | U1-workspace |
| Workflow job or step edit (new `.github/workflows/ci.yml`) | `test-0000394-req-002-pinned-actions.sh` reads every workflow and fails a floating action ref, so `ci.yml` pins each action to a commit SHA. Regression copy: none found | U5-ci |
| New test file (non-suite) | `run-tests.sh`, `run-tests.ps1`, and `test-0000164-req-008-no-process-substitution-loops.sh`. Regression copy: none found | U2-product, U3-stack, U4-telemetry |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| package.json, package-lock.json, tsconfig.base.json, tsconfig.json, eslint.config.mjs, vitest.config.ts | new | U1-workspace |
| .gitignore | 883e3bc | U1-workspace |
| product.yml | new | U2-product |
| docker-compose.yml, .env.example, src/local-stack/** | new | U3-stack |
| src/platform-telemetry/** | new | U4-telemetry |
| .github/workflows/ci.yml | new | U5-ci |
| docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, docs/decisions-index.md, README.md | new | U6-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-workspace | none | package.json, package-lock.json, tsconfig files, eslint.config.mjs, vitest.config.ts, .gitignore | 1 | Every other unit needs the toolchain and the lockfile | package-lock.json |
| U2-product | U1-workspace | product.yml, src/local-stack/tests/product-manifest.test.ts | 2 | none | none |
| U3-stack | U1-workspace | docker-compose.yml, .env.example, src/local-stack/** | 2 | none | port:5432, port:9092, port:8071, port:16686 |
| U4-telemetry | U1-workspace | src/platform-telemetry/** | 2 | none | none |
| U5-ci | U3-stack, U4-telemetry | .github/workflows/ci.yml | 3 | none | none |
| U6-docs | U3-stack, U4-telemetry | docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, docs/decisions-index.md, README.md, plan/changelog/ | 3 | none | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | `vitest` brings `@types/node`, so the workspace lists no extra package | Type check fails, and the step stops for a dependency approval |
| A-002 | GitHub-hosted `ubuntu-latest` runners ship Docker with Compose | The CI stack job fails |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
