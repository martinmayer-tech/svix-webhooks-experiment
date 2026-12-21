---
title: "Feature Brief - Test-and-fix round 1"
summary: "Round 1 of five fixes ten edge-case bugs across core-api and the four partner services, each with a failing test first."
status: "approved"
version: "0.10.0"
---
# Feature Brief - Test-and-fix round 1

**Feature ID:** 0000047-test-round-1

> The agent drafted this brief from roadmap row 11, ADR-0016, the round 1 probe in `discovery.md`, and backlog entries 0000031 to 0000033.

## Business Goal

The north star asks the agent to test everything and explore edge cases for bugs. ADR-0016 runs that goal as five rounds. Round 1 probed every shipped component and confirmed ten bugs in five of them. This round fixes all ten, each with a failing test first. The metrics are tests added, bugs found, and bugs fixed.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| core-api request edges | As a partner developer, I get the status the contract names for an uppercase id, a huge number, an empty body, or an unreadable body, so that my client can rely on the contract | must-have | 1 |
| core-api outbox size | As a partner, I get an event for every write, however large the order, so that no webhook goes missing | must-have | 1 |
| Portal URL check | As a partner, I see the portal refuse a malformed endpoint URL, so that Svix gets only clean URLs | must-have | 1 |
| Receiver and BFF ids | As a partner developer, I can open every event the BFF lists, and a bad cursor gets 400, so that the site never shows a dead link or a false outage | must-have | 1 |
| Site errors | As an operator, I see a 404 for a bad request to the site, not a 500, so that the logs show real faults only | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | existing | Lowercases ids, caps `Money.amount` and `offset`, reads an empty JSON body as none, maps 413 and 415 to 400, and splits outbox batches by size |
| `partner-portal` | microservice | existing | Refuses unsafe URL text and stores the normalised URL |
| `partner-receiver` | microservice | existing | Applies the `EventId` pattern on receipt and on read |
| `partner-bff` | microservice | existing | Checks the cursor itself and answers 400 for a bad one |
| `partner-site` | microservice | existing | Answers 404 for a client error on any route |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | No stored data changes shape |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `core-api` | EventBridge | `PutEvents` | At most 10 entries and 256 KB per call |
| `partner-portal` | Svix | REST | The endpoint URL is the normalised `href` |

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
- The ten fixes, B1 to B7 and backlog entries 0000031 to 0000033.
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
| Event delivery | All 10 events publish when 10 orders of 100 lines arrive at once | A unit test with the size-checking fake |
| Latency | `core-api` read p95 stays under 100 ms, as NFR-001 sets | The existing system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- The `core-api` contract gains only the `maximum` limits on `Money.amount` and `offset`.

### Assumptions
- AWS counts a `PutEvents` entry as the UTF-8 bytes of its source, detail type, detail, and resources, plus 14 bytes for the time. Impact if wrong: a batch near the limit fails, and the retry splits it again.
- Real Svix message ids match `^[A-Za-z0-9_-]{1,128}$`. Impact if wrong: the receiver refuses real deliveries, and the Mac receiver check shows it.

## Scenario Paths

**Happy path:** Each fixed request gets the status its contract names. Every write still publishes its event.

**First-run path:** No setting changes. Each service starts as it does today.

**Error / sad path:** Ten orders of 100 lines all publish. Each bad input gets a 4xx that names its field.

**Cross-session continuity:** Every service keeps its state in memory, as before. No stored data changes shape.

## Acceptance Criteria

- [ ] AC-1: `core-api` finds a record by its uppercase id. It refuses a `Money.amount` or `offset` above `9007199254740991`, and answers 400 for an unreadable body.
- [ ] AC-2: `DELETE` with a JSON content type and no body returns 204 on every `core-api` resource.
- [ ] AC-3: Ten concurrent orders of 100 lines each publish one event, with no `PutEvents` call over 256 KB.
- [ ] AC-4: The portal refuses each of the five malformed URLs from the probe, and stores a clean URL in its normalised form.
- [ ] AC-5: The receiver refuses a `svix-id` that breaks the `EventId` pattern. The BFF answers 400 `VALIDATION_ERROR` for a malformed cursor.
- [ ] AC-6: The site answers 404 for a malformed or empty JSON body on any route.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000031, 0000032, and 0000033: pulled in.
- 0000039: leave for a later round, because it needs a measurement run.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046: leave for later rounds.
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The round comes to about 6.5 points.
