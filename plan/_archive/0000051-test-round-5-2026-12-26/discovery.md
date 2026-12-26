---
title: "Discovery - 0000051-test-round-5"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000051-test-round-5

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside fourteen archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` reset to `origin/main` after PR 16 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.13.0`, policy `max-component-version`.
- Roadmap row 15 is the last of five test-and-fix rounds (ADR-0016), and the last roadmap row.
- Tests: 896 Vitest unit tests and 81 Playwright system tests passed in a clean clone at P0 of this run.

### Edge-case exploration

Three subagents probed in parallel, each with a method that rounds 1 to 4 did not use. A ran seeded generated tests against each contract. B checked the written claims and searched for copies of fixed bugs. C injected faults into the full running stack. Their scripts sit in the scratchpad folder `round5/`.

| Id | Component | Finding | Severity | Size |
|----|-----------|---------|----------|------|
| A1 | `core-api`, `api-events` | The id check accepts a `urn:uuid:` prefix. A list filter then returns 200 and no rows, where REQ-1101 sets 400 | low | S |
| B1 | `webhook-dispatcher` | An SQS call that never answers stalls the poll loop with no log line. `SIGTERM` no longer ends the process, against REQ-304 | medium | S |
| B2 | `core-api`, `webhook-dispatcher`, `partner-portal` | Malformed raw HTTP gets a reply with no envelope and no `nosniff`. ADR-0039 left these three services to this round | low | S |
| B3 | portal, receiver, BFF, site, dispatcher | A bad `HOST` reaches the start error in full, and the error does not name the variable | low | S |
| B4 | `partner-portal` | Latin-1 text gets 201 and a stored U+FFFD, with no error | low | S |
| B5 | portal, BFF, receiver | An unknown route with a bad or large body gets 400 or 413. Each contract sets 404 | low | S |
| B6 | `partner-portal` | A `DELETE` or token `POST` with no body but a JSON content type gets 400 | low | S |
| B7 | `partner-portal`, `webhook-dispatcher` | `SVIX_SERVER_URL` with a user part, query, or fragment passes the check. Every Svix call then fails | low | S |
| B8 | receiver, portal, BFF | A token with spaces passes the settings check. The correct token then always gets 401 | low | S |
| B9 | `partner-portal` | Endpoint registration drops the error of a failed undo. ADR-0036 sets a log line. Probe C found it too, as C2 | low | S |
| C1 | `partner-portal` | Svix creates an endpoint but its reply is lost. The portal returns 502, the endpoint stays, and a retry makes a second one | medium | M |
| C3 | `partner-portal` | Svix creates a partner application but its reply is lost. A partner with no token stays listed | low | S |

- One doc error: the `fastify` row in `docs/architecture-overview.md` omits `webhook-dispatcher`.
- No bug found in these areas:
  - 176,000 random `core-api` steps against an in-memory model, with state, paging, and events compared
  - generated requests against every contract, with no 500 and no unlisted status
  - EventBridge and SQS faults, dispatcher stops, and Svix faults, with no event lost beyond the drops ADR-0010 allows
  - partner isolation and event-type filters
  - the site page against the receiver store after each fault
  - the steps of the Mac guide that need no AWS account
- Observed, not a bug: events sent close together can arrive out of order, because the dispatcher makes 8 calls at once.

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. The agent restarted the daemon after the session container restarted.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000055 holds two waits with no time limit. This round takes in both.
- 0000054, 0000053, 0000046, 0000045, 0000043, 0000042, 0000040, 0000039, 0000037, and 0000029 do not fit the 8-point budget beside 12 new bugs. They stay open for the human to weigh after the final report.
- 0000030 and 0000038 need a pack change.
