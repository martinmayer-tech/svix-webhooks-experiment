---
title: "Discovery - 0000021-svix-webhook-dispatch"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000021-svix-webhook-dispatch

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `src/core-api/` and `src/api-events/` hold source beside three archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `4fdcae2` after PR 5 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.3.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`):
  - `0000018-walking-skeleton`, 2026-12-07: products CRUD, the workspace, and CI.
  - `0000019-core-api-catalogue-and-orders`, 2026-12-08: categories, customers, orders, and referential checks.
  - `0000020-eventbridge-api-events`, 2026-12-08: 11 event types in `api-events`, and an outbox that publishes them to EventBridge.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0004: in-memory data.
  - ADR-0006: support libraries and version holds.
  - ADR-0009: consumers import the event schemas from `api-events`.
  - ADR-0010: delivery is at least once, so a consumer drops repeats by `Detail.id`.
  - ADR-0011: the AWS SDK with an endpoint override, and a local fake for CI.
- Component and data-ownership map:
  - `core-api` owns the four resource stores and the event outbox.
  - `api-events` owns no data.
- Event source: `core-api` sends each event to the bus named by `EVENT_BUS_NAME`, with `Source` `core-api` and `DetailType` set to the type.
- Tests: 54 Vitest unit tests and 38 Playwright system tests. All pass in a clean clone.
- Environment:
  - The session has a Docker client but no Docker daemon. GitHub Actions runners have Docker, so CI can run service containers.
  - The session environment holds AWS credential variables. The agent flagged them and uses neither.
  - `svix` 2.11.2 is the latest Svix SDK at registry.npmjs.org.
  - `@aws-sdk/client-sqs` 3.1187.0 is the latest SQS client.
  - The Svix server needs PostgreSQL. The north star allows that one database.
- Docs: `docs/mac-run-guide.md` holds the full-suite check and the EventBridge bus check.

## Backlog pickup

- 0000009 (Svix dispatch): pull in. It serves this row. Kafka becomes EventBridge, per the north star.
- 0000011, 0000013, 0000015, 0000017: leave. Rows 6 to 8 serve them.
- 0000029, 0000031, 0000032, 0000033: leave. Each is a `core-api` quality gap outside this row.
- 0000030, 0000038: leave. North Star owns both pack fixes.
- 0000037 (durable outbox): leave. The north star allows in-memory data.

## Release size

`releaseSize` is `medium`, so the budget is 8 points.
