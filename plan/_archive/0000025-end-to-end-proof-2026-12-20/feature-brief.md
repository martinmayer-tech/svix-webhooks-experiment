---
title: "Feature Brief - End-to-end proof and Mac run guide"
summary: "One Playwright run drives the whole flow from a core-api write to the partner site, and the Mac guide maps every north-star item to its checks."
status: "approved"
version: "0.9.0"
---
# Feature Brief - End-to-end proof and Mac run guide

**Feature ID:** 0000025-end-to-end-proof

> The agent drafted this brief from roadmap row 10, `plan/north-star.md`, and backlog entry 0000017.

## Business Goal

The north star asks for a proof of Svix as the way partners receive webhooks from API events. Its quality bar asks for Playwright tests of everything that can run end to end. Each system spec today proves one hop. This row adds one run that drives the whole chain in a browser, so a reader sees the proof in one place. The Mac guide then lists each check that the cloud cannot run.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Full flow | As a product owner, I watch a partner register endpoints in the portal and then see every API event in the partner site, so that I know the chain works as one | must-have | 1 |
| Edge cases across hops | As a product owner, I see that a deleted endpoint, a stopped receiver, and a rejected write each leave the other paths unchanged, so that one fault stays local | must-have | 1 |
| Flow timing | As a product owner, I see the time from an API write to a partner's stored event, so that I know the proof is fast enough to demo | must-have | 1 |
| Mac coverage map | As an operator, I read one table that maps each north-star item to its cloud specs and its Mac check, so that I know what is left to run on the Mac | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `end-to-end` | test suite | new | Starts every service, fake AWS, and four receivers. Drives the portal page and the partner site in Chromium |
| `docs/mac-run-guide.md` | doc | existing | Gains the north-star coverage table |

No service changes. Every service keeps its version.

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | The suite writes only through each service's public API |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `end-to-end` | `core-api` | REST | `src/core-api/openapi.yaml` |
| `end-to-end` | `partner-portal` | Browser and REST | The portal page and `src/partner-portal/openapi.yaml` |
| `end-to-end` | `partner-bff` | REST | `src/partner-bff/openapi.yaml` |
| `end-to-end` | `partner-site` | Browser | The site page |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | none. The suite starts the existing Fastify services |
| Database | none |
| ORM | none |
| Testing | Playwright test runner with Chromium, and Vitest for the guide check |
| IaC | none |
| Cloud | none in CI. The Mac guide covers AWS |
| Compute | local Node processes, the local Svix server, and Postgres for Svix |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- The `end-to-end` workspace, its manifest, its docs, and its Playwright config.
- One full-flow spec, the edge-case specs, and the timing check.
- The coverage table in `docs/mac-run-guide.md` and a Vitest check of it.

### Out of Scope
- Changes to any service. A bug the run finds goes to the backlog or to a test round.
- Trace checks. REQ-805 proves the trace path through a real collector.
- Real AWS in CI. The Mac guide covers it.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Flow time | p95 under 5 s from a `core-api` write response to the event in each of four BFF reads | 20 writes in the full-flow spec |
| Run time | The `end-to-end` system suite ends within 3 minutes in CI | The Playwright run time in the CI log |
| Safety | No page, BFF reply, or log line holds a secret or a partner token | A scan in the full-flow spec |

## Constraints and Assumptions

### Constraints
- No database besides Svix's.
- The suite uses its own ports, apart from every other workspace's system tests.
- No child process inherits an `AWS_` value. The suite passes the dummy pair `test` and `test`.

### Assumptions
- Svix delivers to each endpoint on its own queue, so a stopped receiver does not delay the others. Impact if wrong: the edge-case spec fails, and the finding goes to the backlog.
- The local Svix server delivers within 2 s at p95, as `req-506` measured. Impact if wrong: the flow time target fails.

## Scenario Paths

**Happy path:** A partner signs in to the portal page and registers four endpoints, one per auth type. A client makes 12 `core-api` writes that cover the 11 event types. Each receiver stores 12 events. The site shows the 12 events, and the order detail shows its fields.

**First-run path:** The spec creates its own partner, Svix application, and receivers. It removes the Svix application after the run.

**Error / sad path:** A deleted endpoint gets no later event. A stopped receiver does not delay the other three. A write that `core-api` rejects emits no event.

**Cross-session continuity:** Every service holds its state in memory. A rerun starts from a fresh partner. Svix keeps its own history.

## Acceptance Criteria

- [ ] AC-1: A partner registers four endpoints in the portal page, one per auth type. Twelve `core-api` writes give each receiver every one of the 11 event types.
- [ ] AC-2: The site shows the 12 events in Chromium, and the order detail shows the order fields.
- [ ] AC-3: A deleted endpoint, a stopped receiver, and a rejected write each leave the other paths unchanged.
- [ ] AC-4: The flow time p95 stays under 5 s, and no page, reply, or log line holds a secret.
- [ ] AC-5: `docs/mac-run-guide.md` holds a table that maps each north-star item to its cloud specs and its Mac check. A test fails when a Mac check is missing from it.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0 and PostgreSQL 16 run as containers on the host network.
- The session has Playwright 1.63.0 and its Chromium.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000017: pulled in. The full-flow spec is its observable condition. Its Kafka and Jaeger parts are moot.
- 0000011: discarded. The north star asks for no consumer client.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, 0000040, 0000042, 0000043, and 0000045: leave for the test rounds (ADR-0016).
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 7 points.
