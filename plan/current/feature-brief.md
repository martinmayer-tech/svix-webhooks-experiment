---
title: "Feature Brief - Durable event outbox"
summary: "core-api keeps each unsent event in a local file, so a crash, a stop, or a bus outage loses none."
status: "approved"
version: "0.18.0"
---
# Feature Brief - Durable event outbox

**Feature ID:** 0000060-durable-outbox

> The agent drafted this brief from roadmap row 19, `plan/north-star.md`, and backlog entry 0000037.

## Business Goal

The north star asks for a system that is ready for a first real partner. A partner acts on each webhook, so a lost event means a missed order. Today a crash of `core-api` loses every event that has not reached the bus.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Outbox file | As an operator, I know that each accepted write has its event on disk, so that a crash loses none | must-have | 1 |
| Restart | As a partner, I still get the events that waited when `core-api` stopped, so that I miss no change | must-have | 1 |
| Outage | As an operator, I can lose the bus for an hour and lose no event, so that an AWS fault does not reach partners | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All three | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| core-api | service | existing | Keep the outbox file, and send what it holds after a restart |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Event outbox file | core-api | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `core-api` | EventBridge | `PutEvents` | No entry field changes |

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
- One setting for the file, the journal, and the read at start.
- The retry rule for a bus outage, and the stop with events left.
- A guard against two processes on one file.
- A system test that stops `core-api` with `SIGKILL`, and the Mac guide steps.

### Out of Scope
- A durable store for products, categories, customers, and orders (ADR-0004).
- Encryption of the file.

### Deferred
- A sync of each append to the disk. Blocked until a set-up needs events to survive a power loss.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Create latency | p95 under 100 ms with the file on | The existing latency specs |
| Crash | No event of an answered write lost on `SIGKILL` | A system test |
| Restart | 10,000 kept events load within 2 s | A unit test |

## Constraints and Assumptions

### Constraints
- No new dependency and no database.
- Delivery stays at least once (ADR-0010).

### Assumptions
- The file sits on a disk that outlives the process. Impact if wrong: a restart finds no file and loses the events.

## Scenario Paths

**Happy path:** `core-api` stops with events left, starts again, and sends them before any later event.

**First-run path:** no file exists. `core-api` makes one and starts.

**Error / sad path:** the disk is full. The write still succeeds, the event stays in memory, and an error line says so.

**Cross-session continuity:** the file carries the events and their trace headers from one process to the next.

## Acceptance Criteria

- [ ] AC-1: After a `SIGKILL` during a bus outage, a restart sends the event of every answered write.
- [ ] AC-2: A bus outage of any length loses no event below the outbox limit.
- [ ] AC-3: A stop with events left keeps them for the next start.
- [ ] AC-4: A damaged line costs that line only, and a log line counts it.
- [ ] AC-5: A second process on the same file does not start.
- [ ] AC-6: A disk fault never fails a request, and a log line names it.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000037: pulled in whole.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 5 points.
