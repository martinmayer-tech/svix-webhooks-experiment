---
title: "Feature Brief - Dispatch delay by partner count"
summary: "The dispatcher keeps its delay under 2 s at a partner count that a test measures and the docs state."
status: "approved"
version: "0.19.0"
---
# Feature Brief - Dispatch delay by partner count

**Feature ID:** 0000061-dispatch-at-scale

> The agent drafted this brief from roadmap row 20, `plan/north-star.md`, and backlog entry 0000039.

## Business Goal

The north star asks for a system that is ready for a first real partner. An operator needs to know how many partners the dispatcher can serve before webhooks arrive late.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Calls in flight | As an operator, I can set how many Svix calls run at once, so that a distant Svix server does not slow each webhook | must-have | 1 |
| Partner count | As an operator, I know the partner count and event rate that keep the delay under 2 s, so that I can plan growth | must-have | 1 |
| Clean test server | As a developer, I can run the tests many times on one Svix server, so that old applications never slow a run | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All three | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| webhook-dispatcher | service | existing | Hold the setting, the load spec, and the clean-up helper |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None changes | none | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `webhook-dispatcher` | Svix | Create message | No field changes |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | none |
| Cloud | none for this feature |
| Compute | local Node processes |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- `SVIX_MAX_IN_FLIGHT`, with a higher default.
- A system spec that measures the delay at 100 partners, and takes other counts.
- A clean-up of Svix applications after each system suite.

### Out of Scope
- A change to the Svix server or its queue.
- A cached application list, because the list call costs little.

### Deferred
- More than one batch at a time. Blocked until one dispatcher process no longer keeps up.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Dispatch delay | p95 under 2 s at 100 partners and 5 events a second | A system spec |

## Constraints and Assumptions

### Constraints
- No new dependency.
- One Svix application per partner (ADR-0014).

### Assumptions
- A partner sees at most a few events a second. Impact if wrong: the delay grows, and the docs show how to measure it.

## Scenario Paths

**Happy path:** 100 partners get each event well under 2 s after it joins the queue.

**First-run path:** no setting exists, and the default serves a local and a distant Svix.

**Error / sad path:** a bad value stops the start with a line that names the setting.

**Cross-session continuity:** a second test run on the same Svix server finds no application of the first.

## Acceptance Criteria

- [x] AC-1: The dispatcher keeps at most `SVIX_MAX_IN_FLIGHT` calls open.
- [x] AC-2: A spec measures a p95 under 2 s at 100 partners, and the docs state the count, the rate, and the machine.
- [x] AC-3: A system suite leaves no Svix application that it made.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000039: pulled in whole.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 3 points.
