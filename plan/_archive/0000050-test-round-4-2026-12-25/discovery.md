---
title: "Discovery - 0000050-test-round-4"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000050-test-round-4

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside thirteen archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` reset to `origin/main` after PR 15 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.12.0`, policy `max-component-version`.
- Roadmap row 14 is the fourth of five test-and-fix rounds (ADR-0016).
- Tests: 834 Vitest unit tests and 81 Playwright system tests passed in a clean clone at P0 of this run.

### Edge-case exploration

Three subagents probed in parallel by layer: HTTP transport and races, real service processes, and the partner flow end to end with real Svix. Their scripts sit in the scratchpad folder `round4/`.

| Id | Component | Finding | Severity | Size |
|----|-----------|---------|----------|------|
| A1 | `core-api` | The JSON parser ignores the charset and decodes bad bytes as U+FFFD. Latin-1 text gets stored altered with 201, where REQ-1101 sets 400 | low | S |
| A2 | `webhook-dispatcher` | A Svix call that never answers takes 15 s, since the SDK tries 3 times at 5 s. `quirks.md` says the setting avoids that stall | low | S |
| A3 | `webhook-dispatcher`, `core-api` | An unknown route with a bad JSON body gets 400, because the body parser runs before the not-found handler. The contract sets 404 | low | S |
| A4 | `webhook-dispatcher` | A `receive` that rejects with a non-Error stops the poll loop with no log line. REQ-302 sets a log line and a 1 s wait | low | S |
| B1 | `core-api` | `HOST=""` binds every interface. The contract and ADR-0023 set loopback by default | medium | S |
| B2 | `core-api` | `PORT` has no check. Empty or `0` takes a random port, and a bad value or a used port ends in a stack trace | low | S |
| C1 | `partner-site` | A late failed list reply clears a newer list that has already shown. REQ-602 says a late reply gets dropped | low | S |
| C2 | `partner-site` | A late detail reply opens after an error has cleared the page. REQ-604 says an error clears the detail | low | S |
| C3 | `partner-site`, `partner-bff`, `partner-receiver` | Malformed raw HTTP gets the Fastify default 400 or 431 body, with no `nosniff` and no envelope | low | S |

- No new bug found in these areas:
  - content types, body limits, gzip, and lying lengths in `core-api`
  - HEAD on every route, and write races in `core-api`
  - dispatcher poll-loop backoff and health under a Svix fault
  - settings edges in the other five services, and malformed OTEL variables
  - a collector that is down, failing, or slow under load
  - start-up logs, which hold no secret
  - real Svix delivery, retries, deduplication, unicode round trips, and the 413 limit
  - the site's error states with the BFF down, BFF CORS, and path traversal on the site
- Observed, not a bug: a request in flight at `SIGTERM` keeps the process up until the client closes its keep-alive socket. No rule bounds the stop time.

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. The agent restarted the daemon after the session container restarted.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000054 holds the portal's 15 s Svix hang. The A2 fix uses the same pattern, so this round takes it in.
- 0000054 keeps its security findings and the BFF time field check for round 5.
- 0000039 needs a measurement run. 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, 0000046, and 0000053 hold hardening work for round 5.
- 0000030 and 0000038 need a pack change.
