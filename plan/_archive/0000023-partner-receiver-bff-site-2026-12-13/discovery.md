---
title: "Discovery - 0000023-partner-receiver-bff-site"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000023-partner-receiver-bff-site

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Four components in `src/` beside five archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, reset to `origin/main` at `8b6018b` after PR 7 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.5.0`. `docs/about.md` is absent.
- Prior features (`plan/_archive/`):
  - `0000018-walking-skeleton`, 2026-12-07: products CRUD, the workspace, and CI.
  - `0000019-core-api-catalogue-and-orders`, 2026-12-08: categories, customers, orders, and referential checks.
  - `0000020-eventbridge-api-events`, 2026-12-08: 11 event types and an outbox that publishes them to EventBridge.
  - `0000021-svix-webhook-dispatch`, 2026-12-12: a dispatcher that turns queued EventBridge events into Svix messages.
  - `0000022-partner-portal`, 2026-12-12: partner onboarding and endpoint registration with four auth options.
- Constraining ADRs:
  - ADR-0002: TypeScript, Fastify, and npm workspaces.
  - ADR-0004: in-memory data.
  - ADR-0006: support libraries and version holds.
  - ADR-0014: one Svix application per partner. The dispatcher sends each event to every application.
  - ADR-0015: the `svix` SDK 2.11.2 against Svix server v1.105.0.
  - ADR-0016: five test rounds follow row 8.
  - ADR-0017 and ADR-0018: partner tokens in Svix metadata, and endpoint auth as Svix endpoint headers.
  - ADR-0019: Svix on the CI host network with a loopback allowlist.
- Component and data-ownership map:
  - `core-api` owns the four resource stores and the event outbox.
  - `api-events` owns no data. It exports the 11 event type names and schemas.
  - `webhook-dispatcher` owns the Svix event-type registry and the messages it sends.
  - `partner-portal` owns the partner applications, their endpoints, and endpoint headers in Svix.
- Tests: 258 Vitest unit tests and 47 Playwright system tests. All passed in a clean clone at P3 of the last run.

## Svix facts for this row

- The `svix` SDK 2.11.2 exports `Webhook` with `verify(payload, headers)`. It throws `WebhookVerificationError` on a bad signature or an old timestamp.
- Svix sends `svix-id`, `svix-timestamp`, and `svix-signature` with each delivery, plus the stored endpoint headers.
- `GET /v1/endpoints/{endpointId}/secret` on the portal returns the endpoint signing secret to its partner.
- Svix server v1.105.0 delivers to loopback only with `SVIX_WHITELIST_SUBNETS` set. CI sets it to loopback (ADR-0019).

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000013 (consumer registration and verified receiver): pull in. The receiver verifies the Svix signature, refuses a bad one with 401, and ignores a repeat message id.
- 0000011: leave. A typed `core-api` client is not part of row 6.
- 0000015: leave for row 7. 0000017: leave for row 8.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, and 0000040: leave for the test rounds (ADR-0016).
- 0000030 and 0000038: leave. Both need a pack change.
- The backlog review lists 5 entries older than 5 days: 0000011, 0000013, 0000015, 0000017, and 0000029. Each still applies, so each stays or joins this row.

## Release size

`releaseSize` is `medium`, so the budget is 8 points.
