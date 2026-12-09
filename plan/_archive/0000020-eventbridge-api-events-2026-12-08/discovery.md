---
title: "Discovery - 0000020-eventbridge-api-events"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000020-eventbridge-api-events

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `src/core-api/` holds source beside two archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `7cf7153` after PR 4 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.2.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`):
  - `0000018-walking-skeleton`, 2026-12-07: products CRUD, the workspace, and CI.
  - `0000019-core-api-catalogue-and-orders`, 2026-12-08: categories, customers, orders, and referential checks.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0003: contract-first routes.
  - ADR-0004: in-memory data.
  - ADR-0006: support libraries and version holds.
  - ADR-0007: the order model, which names `order.created` and `order.status-changed`.
  - ADR-0008: one write changes one record, so each write maps to one event.
- Component and data-ownership map: `core-api` owns the products, categories, customers, and orders stores. No other component exists.
- Write sites: the route modules in `src/core-api/src/routes/` hold the 11 writes. Each runs its checks and its store write with no `await` between them.
- Tests: 41 Vitest unit tests and 35 Playwright system tests. Both pass in a clean clone.
- Environment:
  - The session has no AWS credentials and no Docker daemon. A real EventBridge bus can be reached only from the Mac.
  - The AWS SDK takes an `endpoint` override. A local HTTP fake can stand in for EventBridge in tests.
  - `@aws-sdk/client-eventbridge` 3.1186.0 is the latest release.
- Docs: `docs/mac-run-guide.md` lists one check today, the full suite on macOS.
