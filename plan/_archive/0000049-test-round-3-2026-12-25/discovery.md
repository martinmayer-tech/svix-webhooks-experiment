---
title: "Discovery - 0000049-test-round-3"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000049-test-round-3

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside twelve archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` reset to `origin/main` after PR 14 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.11.0`, policy `max-component-version`. Five components are at 0.11.0.
- Roadmap row 13 is the third of five test-and-fix rounds (ADR-0016).
- Tests: 770 Vitest unit tests and 81 Playwright system tests passed in a clean clone at P0 of this run.

### Edge-case exploration

Three subagents probed in parallel, each on one group of components. They used Fastify `inject`, the Svix server at port 8071, and Chromium. Their scripts sit in the scratchpad folder `round3/`.

| Id | Component | Finding | Severity | Size |
|----|-----------|---------|----------|------|
| A1 | `core-api` | A partial `PutEvents` failure retries the failed entry after the later ones, so 0, 1, 2 arrive as 1, 2, 0. REQ-1102 says order holds across batches | low | S |
| A2 | `core-api` | A timed-out `close()` loses the aborted batch of 10 with no log line. The close line counts only the queue | low | S |
| A3 | `core-api` | Under concurrent writes, an update event's `occurredAt` runs up to 276 ms behind the record's `updatedAt`. Both claim to be the write time | low | S |
| B1 | `partner-portal` | 11 API key header names pass the portal check, and Svix refuses them. The partner gets 502, where `quirks.md` promises 400 | low | S |
| B2 | `partner-portal` | A failed auth change leaves Svix sending the new header while the view shows the old type. Nothing rolls it back | medium | S |
| B3 | `partner-portal` | A failed onboarding leaves a listed partner with no token, and a retry makes a duplicate | low | S |
| B4 | `partner-portal` | `GET /v1/event-types` returns 502 on a Svix fault. Its contract lists 200 and 401 only | low | S |
| C1 | `partner-receiver` | A signing secret with a bad base64 body passes the settings check. Start-up then fails with an SDK message that echoes one character of it | low | S |
| C2 | `partner-receiver` | A signed delivery with `svix-timestamp` `+N`, `Nabc`, or `N.9` gets 204. The contract pattern is `^[0-9]{1,12}$` | low | S |
| C3 | `partner-bff` | `RECEIVER_URL` with a user part passes the settings check, and then every call fails with 502 | low | S |
| C4 | `partner-bff` | A receiver 400 on the summary call returns 400. The `getSummary` contract lists 200 and 502 only | low | S |

- No new bug found in these areas:
  - event content against the stored record
  - PATCH meaning, email rules, and order totals
  - the status machine and list paging
  - dispatcher shutdown and Svix idempotency
  - the endpoint lifecycle against real Svix, and Svix fault mapping
  - operator token edges and receiver auth types
  - signature labels, store eviction, and BFF totals
  - hostile text on the portal page and the site in Chromium
  - secrets in trace spans

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. The agent restarted the daemon after the session container restarted.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000053 (round 2 open findings) holds hardening work for a later round.
- 0000039 (dispatch delay against the Svix application count) needs a measurement run. It serves a later round.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046 hold hardening work for later rounds.
- 0000030 and 0000038 need a pack change.
