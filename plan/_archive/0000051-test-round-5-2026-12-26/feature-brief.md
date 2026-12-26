---
title: "Feature Brief - Test-and-fix round 5"
summary: "Round 5 of five fixes twelve edge-case bugs and two unbounded waits across seven components, each with a failing test first."
status: "approved"
version: "0.14.0"
---
# Feature Brief - Test-and-fix round 5

**Feature ID:** 0000051-test-round-5

> The agent drafted this brief from roadmap row 15, ADR-0016, and the round 5 probe in `discovery.md`.

## Business Goal

The north star asks the agent to test everything and explore edge cases for bugs. ADR-0016 runs that goal as five rounds, and this is the last. Round 5 used generated tests, claim checks, and fault injection over the full stack. It confirmed twelve bugs in seven components. This round fixes all twelve, and both waits from backlog 0000055. The metrics are tests added, bugs found, and bugs fixed.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Strict ids | As an API client, I get 400 for an id that is not a plain UUID | must-have | 1 |
| Bounded queue and stop | As an operator, I see a hung queue call fail in the log, and every service stops within 2 s | must-have | 1 |
| Same errors everywhere | As a client, I get the envelope for raw HTTP errors and 404 for an unknown route from every service | must-have | 1 |
| Settings that can work | As an operator, I see one named error for a value that the service can never use | must-have | 1 |
| Portal request bodies | As a partner, I never see my text altered, and a request with no body works | must-have | 1 |
| Portal lost replies | As a partner, I never find a leftover endpoint or account after a failed create | must-have | 1 |
| Site time limit | As a partner, I see an error text when the page gets no reply in 10 s | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All seven | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `api-events` | library | existing | Refuses an event id that is not a plain 36-character UUID |
| `core-api` | microservice | existing | Refuses such ids, answers raw HTTP errors in its envelope, and stops within 2 s |
| `webhook-dispatcher` | microservice | existing | Bounds each SQS call, checks its Svix URL, and stops within 2 s of its last batch |
| `partner-portal` | microservice | existing | Clears leftovers after a lost Svix reply, and keeps request text unaltered |
| `partner-receiver` | microservice | existing | Checks its tokens and `HOST`, and answers unknown routes with 404 |
| `partner-bff` | microservice | existing | Checks its tokens and `HOST`, and answers unknown routes with 404 |
| `partner-site` | microservice | existing | Bounds each page fetch, and checks `HOST` |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Svix applications and endpoints | `partner-portal` | New records hold a random `uid`. Nothing else changes |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `webhook-dispatcher` | SQS | AWS SDK | A bounded wait above the 20 s long poll, or a lower limit where the poll is shorter |
| `partner-portal` | Svix | REST | A create whose reply never arrives leaves no listed leftover |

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
- The twelve fixes, A1, B1 to B9, C1, and C3.
- Both waits from backlog 0000055.
- The `fastify` row in `docs/architecture-overview.md`.
- A failing test for each bug before its fix, and the docs that describe the changed behaviour.

### Out of Scope
- The open entries 0000029, 0000037, 0000039, 0000040, 0000042, 0000043, 0000045, 0000046, 0000053, and 0000054.
- A guarantee of event order.
- New features.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| No regression | Every test that passed at the baseline still passes | The clean-clone suite |
| Stop time | Each service exits within 2 s of `SIGTERM` with an idle keep-alive client and no request open | A test per service |
| Page wait | A page fetch with no reply shows the error text within 11 s | A unit test with a held fetch |
| Latency | `core-api` read p95 stays under 100 ms, as NFR-001 sets | The existing system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- No contract gains a field or a route.

### Assumptions
- The portal can delete a leftover by the `uid` it sent with the create. P1 tested it. Svix can still apply a create after the last try, and one warning then points to it (ADR-0042).
- An abort signal bounds a whole SDK call. P1 tested it, since the client option bounds only one try (ADR-0041).

## Scenario Paths

**Happy path:** Every valid request gets the same reply as before. Each event still reaches each partner.

**First-run path:** Valid settings start each service as today. An unusable value stops the start with one line.

**Error / sad path:** A hung SQS call or a lost Svix reply leaves no stuck process and no hidden leftover.

**Cross-session continuity:** Every service keeps its state in memory, as before. Older Svix records hold no `uid` and need none.

## Acceptance Criteria

- [ ] AC-1: `core-api` answers 400 for an id with a `urn:uuid:` prefix, and `api-events` refuses such an event.
- [ ] AC-2: A hung SQS call fails with a log line, and every service exits within 2 s of `SIGTERM` with an idle client.
- [ ] AC-3: Every service answers malformed raw HTTP in its envelope with `nosniff`, and an unknown route with 404 for any body.
- [ ] AC-4: An unusable `HOST`, Svix URL, or token stops the start with one line that names only the variable.
- [ ] AC-5: The portal refuses non-UTF-8 text, and accepts a request with no body and a JSON content type.
- [ ] AC-6: After a create whose Svix reply never arrives, the portal deletes the leftover, or logs that it could not.
- [ ] AC-7: The site shows the error text when a fetch gets no reply in 10 s.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000055: take in both waits. The run deletes the entry.
- All other entries: leave open. They do not fit the budget, or they need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The round comes to about 8 points.
