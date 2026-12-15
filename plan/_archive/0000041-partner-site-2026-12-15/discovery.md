---
title: "Discovery - 0000041-partner-site"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000041-partner-site

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Six components in `src/` beside six archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `6e946a1` after PR 8 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.6.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`):
  - `0000018-walking-skeleton` to `0000021-svix-webhook-dispatch`: `core-api`, events, EventBridge, and Svix dispatch.
  - `0000022-partner-portal`, 2026-12-12: partner onboarding and endpoint registration with four auth options.
  - `0000023-partner-receiver-bff-site`, 2026-12-13: `partner-receiver` and `partner-bff`. The site moved to this row.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0004: in-memory data.
  - ADR-0016: five test rounds follow row 8.
  - ADR-0020: one receiver and one BFF process per partner.
  - ADR-0023: the BFF has no user sign-in. It binds to loopback and allows one CORS origin through `BFF_ALLOWED_ORIGIN`.
- Component and data-ownership map:
  - `partner-receiver` owns received events.
  - `partner-bff` owns no data. It serves `GET /v1/webhooks`, `GET /v1/webhooks/{id}`, and `GET /v1/summary`.
  - `partner-portal` serves a static page from `public/` with `default-src 'self'` and `nosniff`. That page is the only browser code so far.
- Tests: 441 Vitest unit tests and 52 Playwright system tests. All passed in a clean clone at P3 of the last run.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds Chromium and Playwright 1.63.0. CI installs Chromium for the portal browser tests.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- No entry serves row 7.
- 0000015: leave for row 8. 0000017: leave for row 9. 0000011: leave, since a typed `core-api` client is outside this row.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, 0000040, and 0000042: leave for the test rounds (ADR-0016).
- 0000030 and 0000038: leave. Both need a pack change.
- The backlog review lists 10 entries older than 5 days. Each still applies, so each stays.

## Release size

`releaseSize` is `medium`, so the budget is 8 points.
