---
title: "Discovery - 0000022-partner-portal"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000022-partner-portal

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `src/core-api/`, `src/api-events/`, and `src/webhook-dispatcher/` hold source beside four archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `67185f2` after PR 6 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.4.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`):
  - `0000018-walking-skeleton`, 2026-12-07: products CRUD, the workspace, and CI.
  - `0000019-core-api-catalogue-and-orders`, 2026-12-08: categories, customers, orders, and referential checks.
  - `0000020-eventbridge-api-events`, 2026-12-08: 11 event types and an outbox that publishes them to EventBridge.
  - `0000021-svix-webhook-dispatch`, 2026-12-12: a dispatcher that turns queued EventBridge events into Svix messages.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0004: in-memory data.
  - ADR-0006: support libraries and version holds.
  - ADR-0014: one Svix application per partner, and the dispatcher sends each event to every application.
  - ADR-0015: the `svix` SDK 2.11.2 against Svix server v1.105.0.
  - ADR-0016: five test rounds follow row 8.
- Component and data-ownership map:
  - `core-api` owns the four resource stores and the event outbox.
  - `api-events` owns no data.
  - `webhook-dispatcher` owns the Svix event-type registry and the messages it sends.
  - The Svix server stores applications, endpoints, endpoint headers, and signing secrets.
- Tests: 87 Vitest unit tests and 41 Playwright system tests. All pass in a clean clone.

## Svix probe (local server v1.105.0)

- `POST /app/{app}/endpoint/` ignores the `headers` field. The endpoint stores no headers.
- `PUT /app/{app}/endpoint/{id}/headers/` stores headers and returns 204.
- `GET .../headers/` lists `Authorization` and `X-Api-Key` under `sensitive` and returns no values.
- A header with the `X-Svix-` prefix gets 422.
- Endpoint `metadata` stores string pairs and returns them on read.
- Application `metadata` stores string pairs too.

## Environment

- The session has no Docker daemon. A local Svix server runs from the extracted image, with PostgreSQL 16.
- The session holds AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000013 (consumer registration and verified receiver): leave. Row 6 builds the receiver. This row covers registration through the portal.
- 0000011, 0000015, 0000017: leave. Rows 6 to 8 serve them.
- 0000029, 0000031, 0000032, 0000033, 0000037: leave. The test rounds after row 8 cover `core-api` quality.
- 0000030, 0000038: leave. North Star owns both pack fixes.
- The backlog review lists 4 entries older than 5 days: 0000011, 0000013, 0000015, and 0000017. Each still applies to rows 6 to 8, so each stays.

## Release size

`releaseSize` is `medium`, so the budget is 8 points.
