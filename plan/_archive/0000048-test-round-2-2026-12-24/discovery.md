---
title: "Discovery - 0000048-test-round-2"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000048-test-round-2

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside eleven archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` reset to `origin/main` at `1d8cb4d` after PR 13 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.10.0`, policy `max-component-version`. Five components are at 0.10.0.
- Roadmap row 12 is the second of five test-and-fix rounds (ADR-0016). Each round probes new areas and reads the earlier round's findings.
- Tests: 649 Vitest unit tests and 81 Playwright system tests passed in a clean clone at P0 of this run.

### Edge-case exploration

A subagent probed each component in process with Fastify `inject`, and probed the Svix server at port 8071. Its scripts sit in the scratchpad folder `round2/`.

| Id | Component | Finding | Severity | Size |
|----|-----------|---------|----------|------|
| C1 | `core-api` | `limit=Infinity`, `limit=1e400`, and `offset=-Infinity` each return 200 with `null` in `pagination`. `limit=0x10` and `offset=0b11` also pass. The contract sets whole numbers, and the round 1 maximum does not stop a non-finite value | low | S |
| C2 | `partner-portal` | A partner name of 51 emoji and a description of 101 emoji each get 400. The checks count UTF-16 units. The contract `maxLength` counts code points | low | S |
| C3 | `partner-portal`, `partner-receiver`, `partner-bff`, `webhook-dispatcher` | `GET /%E0%A4%A` returns Fastify's own 400 body, which echoes the raw path and has no `nosniff`. Backlog 0000052 | low | S |
| C4 | `partner-portal`, `partner-receiver`, `partner-bff` | A path part over the parameter limit returns Fastify's 414 body. No contract lists 414. Backlog 0000052 | low | S |
| C5 | `webhook-dispatcher` | An unknown path returns Fastify's default 404 body. The dispatcher has no error envelope | low | S |

- S-002 and S-004 of backlog 0000052 still reproduce. The portal accepts `https://0x7f000001/` as `127.0.0.1`. The outbox tries an entry over 256 KB 5 times.
- No new bug found in these areas:
  - concurrent `core-api` status changes, slugs, and deletes
  - the dispatcher's Svix error paths and message deletes
  - Svix idempotency per application
  - concurrent repeat deliveries to the receiver
  - tracing header edges
  - HTTP method edges on every service

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. The agent restarted the daemon after the session container restarted.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000052 (round 1 open findings) reproduces in full and serves this round.
- 0000039 (dispatch delay against the Svix application count) needs a measurement run. It serves a later round.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046 hold hardening work for later rounds.
- 0000030 and 0000038 need a pack change.
