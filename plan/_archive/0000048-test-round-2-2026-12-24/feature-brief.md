---
title: "Feature Brief - Test-and-fix round 2"
summary: "Round 2 of five fixes seven edge-case bugs across core-api, the dispatcher, the portal, the receiver, and the BFF, each with a failing test first."
status: "approved"
version: "0.11.0"
---
# Feature Brief - Test-and-fix round 2

**Feature ID:** 0000048-test-round-2

> The agent drafted this brief from roadmap row 12, ADR-0016, the round 2 probe in `discovery.md`, and backlog entry 0000052.

## Business Goal

The north star asks the agent to test everything and explore edge cases for bugs. ADR-0016 runs that goal as five rounds. Round 2 probed areas that round 1 did not cover. It confirmed five new bugs and two open findings from round 1. This round fixes all seven, each with a failing test first. The metrics are tests added, bugs found, and bugs fixed.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| core-api page numbers | As a partner developer, I get 400 for a `limit` or `offset` that is not a plain whole number, so that a reply never holds `null` in its pagination | must-have | 1 |
| core-api oversized event | As an operator, I see one log line for an event too large for EventBridge, so that the outbox does not retry a call that cannot pass | must-have | 1 |
| Portal input limits | As a partner, I can use emoji up to each stated length, and the portal refuses a private host, so that the limits match the contract and Svix calls only public hosts | must-have | 1 |
| Framework errors | As a partner developer, I get each service's own error envelope for a bad URL or a long path part, so that every reply matches its contract | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | existing | Accepts decimal digits only for `limit` and `offset`, and drops an oversized event without a retry |
| `webhook-dispatcher` | worker | existing | Answers a bad URL and an unknown path in the `core-api` error envelope |
| `partner-portal` | microservice | existing | Counts code points for length limits, refuses private hosts, and maps framework errors to its envelope |
| `partner-receiver` | microservice | existing | Maps framework errors to its envelope |
| `partner-bff` | microservice | existing | Maps framework errors to its envelope |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | No stored data changes shape |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `core-api` | EventBridge | `PutEvents` | At most 10 entries and 256 KB per call. A larger entry never leaves the outbox |
| `partner-portal` | Svix | REST | The endpoint URL names a public host unless `PORTAL_ALLOW_HTTP` is on |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Database | none |
| ORM | none |
| Testing | Vitest and the Playwright test runner |
| IaC | none |
| Cloud | none in CI |
| Compute | local Node processes |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- The seven fixes, C1 to C5 and backlog items S-002 and S-004.
- A failing test for each bug before its fix, and the docs that describe the changed behaviour.

### Out of Scope
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046.
- The dispatch delay measurement in 0000039.
- New features.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| No regression | Every test that passed at the baseline still passes | The clean-clone suite |
| Local runs | The end-to-end and tracing suites still register `http://127.0.0.1` endpoints | The clean-clone suite |
| Latency | `core-api` read p95 stays under 100 ms, as NFR-001 sets | The existing system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- No contract gains a field. The receiver and BFF event read routes gain a 400 status (ADR-0032).

### Assumptions
- Every local run that registers a loopback endpoint turns on `PORTAL_ALLOW_HTTP`. Impact if wrong: that run gets 400 on endpoint create, and its suite fails at once.
- No event today passes 256 KB. Impact if wrong: such an event drops at once with a log line, where today it drops after 5 tries.

## Scenario Paths

**Happy path:** Each fixed request gets the status its contract names. Every write still publishes its event.

**First-run path:** No setting changes. Each service starts as it does today.

**Error / sad path:** Each bad input and each bad URL gets a 4xx in the service's own envelope.

**Cross-session continuity:** Every service keeps its state in memory, as before. No stored data changes shape.

## Acceptance Criteria

- [ ] AC-1: `core-api` answers 400 `VALIDATION_ERROR` for `limit` or `offset` given as `Infinity`, `1e400`, `0x10`, `0b11`, or `1e1`.
- [ ] AC-2: The `core-api` outbox logs an entry over 256 KB once and drops it, with no `PutEvents` call that holds it.
- [ ] AC-3: The portal accepts a partner name of 100 emoji and a description of 200 emoji, and refuses one more of each.
- [ ] AC-4: With `PORTAL_ALLOW_HTTP` off, the portal refuses loopback, private, link-local, and metadata hosts, including `0x7f000001` and `2130706433`.
- [ ] AC-5: The portal, the receiver, the BFF, and the dispatcher answer `GET /%E0%A4%A` in their own error envelope with `nosniff`, and never echo the raw path.
- [ ] AC-6: The portal, the receiver, and the BFF answer a path part over the parameter limit in their envelope with a contract status, never 414. The dispatcher answers an unknown path with 404 in the `core-api` envelope.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000052: pulled in.
- 0000039: leave for a later round, because it needs a measurement run.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046: leave for later rounds.
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The round comes to about 6 points.
