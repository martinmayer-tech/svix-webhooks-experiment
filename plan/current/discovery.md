---
title: "Discovery - 0000047-test-round-1"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000047-test-round-1

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside ten archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` at `9d403b6`, two commits past `origin/main` at `49f51ab` after PR 12 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.9.0`, policy `max-component-version`. `api-events` is at 0.1.0. Seven components are at 0.8.0, and `end-to-end` is at 0.9.0.
- Roadmap row 11 is the first of five test-and-fix rounds (ADR-0016). Each round explores edge cases over every shipped component. P2 adds a failing test for each bug, then the fix.
- Tests: 582 Vitest unit tests and 78 Playwright system tests passed in a clean clone at P0 of this run.

### Edge-case exploration

A subagent probed each component in process with Fastify `inject`. Its scripts sit in the scratchpad folder `round1/`.

| Id | Component | Finding | Severity | Size |
|----|-----------|---------|----------|------|
| B1 | `core-api` | The outbox batches `PutEvents` entries by count only. Ten orders of 100 lines make calls of about 374 KB. The fake refuses each call over 256 KB, and the outbox drops all 10 events after 5 tries | medium | M |
| B2 | `partner-bff` | `GET /v1/webhooks?cursor=abc` returns 502 `UPSTREAM_ERROR`. REQ-505 says the BFF checks its query itself and answers 400 | medium | S |
| B3 | `partner-portal` | `checkUrl` checks the parsed URL but stores the raw text. A leading space, a tab, `https:hooks.example`, backslashes, and an empty user part each return 201 | low | S |
| B4 | `partner-receiver`, `partner-bff` | A delivery whose `svix-id` breaks the `EventId` pattern, such as `msg.dot`, gets stored and listed. The BFF then answers 404 when the event is opened | low | S |
| B5 | `partner-site` | A request with a JSON content type and a malformed or empty body returns 500 on any path | low | S |
| B6 | `core-api` | A body with no content type returns 415, and a 2 MB body returns 413. Neither status is in `openapi.yaml`. REQ-003 sets 400 `VALIDATION_ERROR` | low | S |
| B7 | `core-api` | `offset=1e21` returns 200 and echoes `1e+21`. `offset` has no maximum | low | S |

- No bug found in `api-events`, `webhook-dispatcher`, or `tracing`. The probes covered malformed SQS bodies, schema strictness against 20 emitted events, and tracing settings and header edge cases.

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. The agent restarted the daemon after the session container restarted.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000031 (uppercase UUID), 0000032 (Money maximum), and 0000033 (empty JSON body on `DELETE`) still reproduce. Each serves this round.
- 0000039 (dispatch delay against the Svix application count) needs a measurement run. It serves a later round.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046 hold hardening work for later rounds.
- 0000030 and 0000038 need a pack change.
