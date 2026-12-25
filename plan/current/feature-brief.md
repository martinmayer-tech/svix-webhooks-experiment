---
title: "Feature Brief - Test-and-fix round 3"
summary: "Round 3 of five fixes eleven edge-case bugs across core-api, the portal, the receiver, and the BFF, each with a failing test first."
status: "approved"
version: "0.12.0"
---
# Feature Brief - Test-and-fix round 3

**Feature ID:** 0000049-test-round-3

> The agent drafted this brief from roadmap row 13, ADR-0016, and the round 3 probe in `discovery.md`.

## Business Goal

The north star asks the agent to test everything and explore edge cases for bugs. ADR-0016 runs that goal as five rounds. Round 3 sent three probes in parallel over new areas and confirmed eleven bugs in four components. This round fixes all eleven, each with a failing test first. The metrics are tests added, bugs found, and bugs fixed.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| core-api event outbox | As an operator, I see every lost event in the log and each event carries its write time, so that I can trust the event record | must-have | 1 |
| Portal and Svix in step | As a partner, I get a clear error and a portal view that matches what Svix sends, so that a failed change never leaves a hidden state | must-have | 1 |
| Receiver input checks | As an operator, I see a named error for a bad signing secret, and the receiver refuses an odd timestamp | must-have | 1 |
| BFF settings and summary | As an operator, I see a named error for a bad receiver URL, and the summary replies match the contract | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | existing | Logs every event a close drops, and stamps each event with its record's write time |
| `partner-portal` | microservice | existing | Refuses header names Svix refuses, undoes half-done Svix changes, and lists 502 on event types |
| `partner-receiver` | microservice | existing | Checks the signing secret at start-up and the timestamp pattern on receipt |
| `partner-bff` | microservice | existing | Refuses a receiver URL with a user part, and maps a summary 400 from the receiver to 502 |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | No stored data changes shape |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `core-api` | EventBridge | `PutEvents` | EventBridge keeps no order. A retried entry may arrive after later ones |
| `partner-portal` | Svix | REST | A failed second step undoes the first. An auth change writes metadata before headers |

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
- The eleven fixes, A1 to A3, B1 to B4, and C1 to C4.
- A failing test for each bug before its fix, and the docs that describe the changed behaviour.

### Out of Scope
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, 0000046, and 0000053.
- The dispatch delay measurement in 0000039.
- New features.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| No regression | Every test that passed at the baseline still passes | The clean-clone suite |
| Event loss logging | A close that drops events logs the full count | A unit test with a hanging fake |
| Latency | `core-api` read p95 stays under 100 ms, as NFR-001 sets | The existing system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- No contract gains a field. Two portal and BFF routes gain or keep a listed status only.

### Assumptions
- Svix v1.105 refuses the 11 header names that the probe found, and no others in common use. Impact if wrong: another name still gets 502, and a later round finds it.
- A Svix call that undoes a failed second step succeeds. Impact if wrong: the portal logs the failed undo and returns 502, as the create path does.

## Scenario Paths

**Happy path:** Each fixed request gets the status its contract names. Every write still publishes its event.

**First-run path:** A valid setting starts each service as today. A bad secret or URL stops the start with a named variable.

**Error / sad path:** A Svix fault mid-change leaves Svix and the portal view in step.

**Cross-session continuity:** Every service keeps its state in memory, as before. No stored data changes shape.

## Acceptance Criteria

- [ ] AC-1: A `core-api` close that times out logs every event it drops, the aborted batch included. Each event's `occurredAt` equals its record's write time.
- [ ] AC-2: The living `core-api` docs say a retried entry may arrive after later entries, as ADR-0010 retries only failed entries.
- [ ] AC-3: The portal answers 400 for each of the 11 probed header names Svix refuses. A failed auth change or onboarding leaves no half-done state.
- [ ] AC-4: `GET /v1/event-types` lists 502 in its contract.
- [ ] AC-5: The receiver refuses a signing secret with a bad base64 body at start-up and names the variable only. It answers 400 for a `svix-timestamp` outside `^[0-9]{1,12}$`.
- [ ] AC-6: The BFF refuses a `RECEIVER_URL` with a user part at start-up. A receiver 400 on the summary call returns 502.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- No entry serves this round.
- 0000039: leave for a later round, because it needs a measurement run.
- 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, 0000046, and 0000053: leave for later rounds.
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The round comes to about 6 points.
