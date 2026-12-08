---
title: "Discovery - 0000019-core-api-catalogue-and-orders"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000019-core-api-catalogue-and-orders

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `src/core-api/` holds source beside the archive `plan/_archive/0000018-walking-skeleton-2026-12-07/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `12729a1` after PR 3 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.1.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`): `0000018-walking-skeleton`, 2026-12-07. Products CRUD in `core-api` from an OpenAPI contract, with in-memory data and CI.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0003: contract-first routes from `src/core-api/openapi.yaml`.
  - ADR-0004: in-memory data for `core-api`.
  - ADR-0005: API key auth in the `x-api-key` header.
  - ADR-0006: support libraries and version holds.
- Component and data-ownership map (`docs/component-registry.md`): `core-api` owns products. No other component exists yet.
- Code shape: `src/core-api/src/store.ts` holds one products `Map`. `app.ts` registers the products routes from the contract.
- Tests: 18 Vitest unit tests and 16 Playwright system tests. Both pass in a clean clone.
- Backlog: 8 open entries. The build log records each pickup decision.
- Pack defects open: backlog 0000028 and 0000030. North Star commit `87526af` fixes 0000028 upstream. The repo's pack copy predates it, so P1 keeps `src/` writes out of P1 commits.
