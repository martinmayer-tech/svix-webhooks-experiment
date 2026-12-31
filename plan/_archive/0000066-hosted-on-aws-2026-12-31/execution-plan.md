# Execution Plan - Production images

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Version:** 0.24.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-2501-production-build.md](requirements/req-2501-production-build.md) | Each service builds to one file that plain Node runs |
| [req-2502-service-images.md](requirements/req-2502-service-images.md) | Each service has a small image that runs without root |
| [req-2503-trusted-proxy.md](requirements/req-2503-trusted-proxy.md) | Behind a listed proxy, each caller has its own limit |
| [req-2504-whole-system-from-images.md](requirements/req-2504-whole-system-from-images.md) | An event crosses the system in containers only |

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-2501 AC-1, AC-2 |
| AC-2 | REQ-2502 AC-1, AC-2, AC-3 |
| AC-3 | REQ-2503 AC-1, AC-2, AC-3 |
| AC-4 | REQ-2504 AC-1, AC-2 |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Cost | Size of each image | under 250 MB | REQ-2502 AC-1 |
| NFR-002 | Reliability | Time from `SIGTERM` to exit | under 10 s | REQ-2502 AC-2 |
| NFR-003 | Security | Callers blocked by another one behind the same proxy | 0 | REQ-2503 AC-1 |

## API Summary

No API changes.

## Data Model Summary

No stored data changes shape. `core-api` keeps its outbox file, on a mounted folder in a container.

## Component Interactions

```mermaid
flowchart LR
    Src[Six services in TypeScript] --> B[npm run build]
    B --> D[dist, one folder for each]
    D --> I[npm run images]
    I --> C[Six containers]
    P[Partner] --> LB[Load balancer adds X-Forwarded-For]
    LB -->|TLS| C
```

## Test impact

The scan grepped the test folders for `rate-limit`, `request.ip`, `src/server.ts`, and `ChildService`.

| Cause | Test | Unit |
|-------|------|------|
| Shared file change | `src/core-api/tests/unit/test-req-1601-limiter.test.ts` compares the four copies | U1-trusted-proxy |
| Helper change | Each end-to-end spec starts services through `src/end-to-end/tests/system/support.ts` | U3-whole-system |

## Branch-point reads

Base: `origin/main` at `14f0ba5`, read after `git fetch origin`.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/rate-limit.ts | feccbc0 | U1-trusted-proxy |
| src/core-api/src/app.ts | 10dae1d | U1-trusted-proxy |
| src/core-api/src/server.ts | 10dae1d | U1-trusted-proxy |
| src/partner-portal/src/rate-limit.ts | feccbc0 | U1-trusted-proxy |
| src/partner-portal/src/app.ts | 14f0ba5 | U1-trusted-proxy |
| src/partner-portal/src/server.ts | b119558 | U1-trusted-proxy |
| src/partner-receiver/src/rate-limit.ts | feccbc0 | U1-trusted-proxy |
| src/partner-receiver/src/app.ts | 05bf65f | U1-trusted-proxy |
| src/partner-receiver/src/server.ts | 05bf65f | U1-trusted-proxy |
| src/partner-bff/src/rate-limit.ts | feccbc0 | U1-trusted-proxy |
| src/partner-bff/src/app.ts | b119558 | U1-trusted-proxy |
| src/partner-bff/src/server.ts | 05bf65f | U1-trusted-proxy |
| src/core-api/tests/unit/test-req-1601-limiter.test.ts | feccbc0 | U1-trusted-proxy |
| src/core-api/tests/unit/test-req-2503-trusted-proxy.test.ts | new | U1-trusted-proxy |
| src/partner-portal/tests/unit/test-req-2503-trusted-proxy.test.ts | new | U1-trusted-proxy |
| src/partner-receiver/tests/unit/test-req-2503-trusted-proxy.test.ts | new | U1-trusted-proxy |
| src/partner-bff/tests/unit/test-req-2503-trusted-proxy.test.ts | new | U1-trusted-proxy |
| package.json | 12729a1 | U2-build-and-images |
| package-lock.json | 49f51ab | U2-build-and-images |
| eslint.config.mjs | 12729a1 | U2-build-and-images |
| .dockerignore | new | U2-build-and-images |
| src/service-images/package.json | new | U2-build-and-images |
| src/service-images/tsconfig.json | new | U2-build-and-images |
| src/service-images/vitest.config.ts | new | U2-build-and-images |
| src/service-images/playwright.config.ts | new | U2-build-and-images |
| src/service-images/src/build.ts | new | U2-build-and-images |
| src/service-images/src/health-check.ts | new | U2-build-and-images |
| src/service-images/src/images.ts | new | U2-build-and-images |
| src/service-images/Dockerfile | new | U2-build-and-images |
| src/service-images/tests/unit/test-req-2501-production-build.test.ts | new | U2-build-and-images |
| src/service-images/tests/system/req-2502-service-images.spec.ts | new | U2-build-and-images |
| src/end-to-end/tests/system/support.ts | 10dae1d | U3-whole-system |
| src/end-to-end/tests/system/req-2504-from-images.spec.ts | new | U3-whole-system |
| .github/workflows/ci.yml | 47ad832 | U3-whole-system |
| src/service-images/component.yml | new | U4-living-docs |
| src/service-images/docs/ | new | U4-living-docs |
| src/core-api/component.yml | 10dae1d | U4-living-docs |
| src/core-api/docs/interface-contract.md | 10dae1d | U4-living-docs |
| src/core-api/docs/quirks.md | 10dae1d | U4-living-docs |
| src/core-api/docs/risk.md | 10dae1d | U4-living-docs |
| src/core-api/docs/test-coverage.md | 10dae1d | U4-living-docs |
| src/partner-portal/component.yml | 14f0ba5 | U4-living-docs |
| src/partner-portal/docs/interface-contract.md | 14f0ba5 | U4-living-docs |
| src/partner-portal/docs/quirks.md | 14f0ba5 | U4-living-docs |
| src/partner-portal/docs/risk.md | 14f0ba5 | U4-living-docs |
| src/partner-portal/docs/test-coverage.md | 14f0ba5 | U4-living-docs |
| src/partner-receiver/component.yml | 05bf65f | U4-living-docs |
| src/partner-receiver/docs/interface-contract.md | 05bf65f | U4-living-docs |
| src/partner-receiver/docs/quirks.md | 05bf65f | U4-living-docs |
| src/partner-receiver/docs/risk.md | 05bf65f | U4-living-docs |
| src/partner-receiver/docs/test-coverage.md | 05bf65f | U4-living-docs |
| src/partner-bff/component.yml | b119558 | U4-living-docs |
| src/partner-bff/docs/interface-contract.md | b119558 | U4-living-docs |
| src/partner-bff/docs/quirks.md | b119558 | U4-living-docs |
| src/partner-bff/docs/risk.md | 05bf65f | U4-living-docs |
| src/partner-bff/docs/test-coverage.md | b119558 | U4-living-docs |
| src/end-to-end/component.yml | 14f0ba5 | U4-living-docs |
| src/end-to-end/docs/test-coverage.md | 14f0ba5 | U4-living-docs |
| docs/mac-run-guide.md | 14f0ba5 | U4-living-docs |
| docs/architecture-overview.md | 14f0ba5 | U4-living-docs |
| docs/dependency-graph.md | 05bf65f | U4-living-docs |
| docs/component-registry.md | 14f0ba5 | U4-living-docs |
| docs/decisions-index.md | 14f0ba5 | U4-living-docs |
| product.yml | 14f0ba5 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-trusted-proxy | none | src/core-api/src/rate-limit.ts, src/core-api/src/app.ts, src/core-api/src/server.ts, src/partner-portal/src/rate-limit.ts, src/partner-portal/src/app.ts, src/partner-portal/src/server.ts, src/partner-receiver/src/rate-limit.ts, src/partner-receiver/src/app.ts, src/partner-receiver/src/server.ts, src/partner-bff/src/rate-limit.ts, src/partner-bff/src/app.ts, src/partner-bff/src/server.ts, src/core-api/tests/unit/test-req-1601-limiter.test.ts, src/core-api/tests/unit/test-req-2503-trusted-proxy.test.ts, src/partner-portal/tests/unit/test-req-2503-trusted-proxy.test.ts, src/partner-receiver/tests/unit/test-req-2503-trusted-proxy.test.ts, src/partner-bff/tests/unit/test-req-2503-trusted-proxy.test.ts | 1 | The images hold this code | none |
| U2-build-and-images | U1-trusted-proxy | package.json, package-lock.json, eslint.config.mjs, .dockerignore, src/service-images/package.json, src/service-images/tsconfig.json, src/service-images/vitest.config.ts, src/service-images/playwright.config.ts, src/service-images/src/build.ts, src/service-images/src/health-check.ts, src/service-images/src/images.ts, src/service-images/Dockerfile, src/service-images/tests/unit/test-req-2501-production-build.test.ts, src/service-images/tests/system/req-2502-service-images.spec.ts | 2 | The proof runs the images | Docker |
| U3-whole-system | U1-trusted-proxy, U2-build-and-images | src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-2504-from-images.spec.ts, .github/workflows/ci.yml | 3 | It runs the finished images | Docker, Svix |
| U4-living-docs | U1-trusted-proxy, U2-build-and-images, U3-whole-system | src/service-images/component.yml, src/service-images/docs/, src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/risk.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/risk.md, src/partner-bff/docs/test-coverage.md, src/end-to-end/component.yml, src/end-to-end/docs/test-coverage.md, docs/mac-run-guide.md, docs/architecture-overview.md, docs/dependency-graph.md, docs/component-registry.md, docs/decisions-index.md, product.yml | 4 | It describes the finished code | none |

The agent builds all four units in its own context, because each one needs the one before.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | The balancer adds the caller address at the right end of `X-Forwarded-For` | Callers share a count again |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
