---
title: "Feature Brief - Test-and-fix round 4"
summary: "Round 4 of five fixes nine edge-case bugs and the portal Svix hang across six services, each with a failing test first."
status: "approved"
version: "0.13.0"
---
# Feature Brief - Test-and-fix round 4

**Feature ID:** 0000050-test-round-4

> The agent drafted this brief from roadmap row 14, ADR-0016, and the round 4 probe in `discovery.md`.

## Business Goal

The north star asks the agent to test everything and explore edge cases for bugs. ADR-0016 runs that goal as five rounds. Round 4 probed by layer: HTTP transport, real processes, and the partner flow with real Svix. It confirmed nine bugs in six components. This round fixes all nine and the portal Svix hang from backlog 0000054. The metrics are tests added, bugs found, and bugs fixed.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| core-api input and settings | As an operator, I trust that core-api refuses unreadable text, binds to loopback by default, and names a bad setting | must-have | 1 |
| Bounded Svix calls | As an operator, I see a hung Svix call fail within about 5 s in the dispatcher and the portal | must-have | 1 |
| Dispatcher robustness | As an operator, I see an unknown route get 404 and a strange receive error keep the poll loop alive | must-have | 1 |
| Site late replies | As a partner, I never see a stale reply overwrite a newer page state | must-have | 1 |
| Raw HTTP errors | As a client, I get each service's own envelope and `nosniff` for malformed raw HTTP | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | existing | Refuses non-UTF-8 bodies, answers 404 for unknown routes, and checks `PORT` and `HOST` |
| `webhook-dispatcher` | microservice | existing | Bounds each Svix call to 5 s, answers 404 for unknown routes, and survives any receive error |
| `partner-portal` | microservice | existing | Bounds each Svix call to 5 s |
| `partner-site` | microservice | existing | Drops late replies, cancels open requests on an error, and answers raw HTTP errors with 400 in its envelope |
| `partner-bff` | microservice | existing | Answers raw HTTP errors in its envelope |
| `partner-receiver` | microservice | existing | Answers raw HTTP errors in its envelope |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | No stored data changes shape |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `webhook-dispatcher` | Svix | REST | One try of at most 5 s per call. SQS redelivers a failed message |
| `partner-portal` | Svix | REST | One try of at most 5 s per call. The partner gets 502 |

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
- The nine fixes, A1 to A4, B1, B2, and C1 to C3.
- The portal Svix time limit from backlog 0000054.
- A failing test for each bug before its fix, and the docs that describe the changed behaviour.

### Out of Scope
- The security findings in backlog 0000053 and 0000054, and the BFF time field check.
- A bound on the stop time with keep-alive sockets open.
- A page timeout on the site.
- New features.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| No regression | Every test that passed at the baseline still passes | The clean-clone suite |
| Svix call time | A hung Svix call fails within 6 s | A unit test with a listener that never answers |
| Latency | `core-api` read p95 stays under 100 ms, as NFR-001 sets | The existing system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- No contract gains a field or a route.

### Assumptions
- The Svix SDK takes a retry count of zero. Impact if wrong: the services wrap each call in their own time limit.
- SQS redelivery replaces the SDK retries in the dispatcher. Impact if wrong: a brief Svix fault delays a delivery by one visibility timeout.

## Scenario Paths

**Happy path:** Every valid request gets the same reply as before. Every write still publishes its event.

**First-run path:** Valid settings start each service as today. A bad `core-api` `PORT` or `HOST` stops the start with one line.

**Error / sad path:** A hung Svix call fails within about 5 s. A late site reply never overwrites a newer state.

**Cross-session continuity:** Every service keeps its state in memory, as before. No stored data changes shape.

## Acceptance Criteria

- [ ] AC-1: `core-api` answers 400 for a foreign charset or bad UTF-8 bytes, and 404 for an unknown route with any body.
- [ ] AC-2: `core-api` binds to 127.0.0.1 for an empty `HOST`, and refuses a bad `PORT` or a used port with one line.
- [ ] AC-3: A Svix call that never answers fails within 6 s in the dispatcher and the portal.
- [ ] AC-4: The dispatcher answers 404 for an unknown route with any body, and its poll loop survives a non-Error rejection.
- [ ] AC-5: The site drops a late summary, list, or detail reply after a newer request or an error.
- [ ] AC-6: The site, the BFF, and the receiver answer malformed raw HTTP with 400 in their own envelope with `nosniff`.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000054: take in the portal Svix hang. Leave the rest for round 5.
- 0000039: leave for round 5, because it needs a measurement run.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, 0000046, and 0000053: leave for round 5.
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The round comes to about 6 points.
