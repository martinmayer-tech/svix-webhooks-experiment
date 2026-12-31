---
title: "Feature Brief - Delivery log and replay"
summary: "A partner reads each delivery attempt in the portal, and sends failed events again."
status: "approved"
version: "0.22.0"
---
# Feature Brief - Delivery log and replay

**Feature ID:** 0000064-delivery-log-and-replay

> The agent drafted this brief from roadmap row 23 and `plan/north-star.md`.

## Business Goal

The north star asks for a partner that can find and fix a failed delivery alone. Today the partner sees no delivery at all.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Delivery log | As a partner, I read each delivery attempt and its response, so that I find a failed delivery alone | must-have | 1 |
| Retry | As a partner, I send one event again, so that I repair one failed delivery | must-have | 1 |
| Replay | As a partner, I send every failed event since a date again, so that I repair an outage in one step | must-have | 1 |
| Test event | As a partner, I send a test event to one endpoint, so that I check it before real events arrive | must-have | 1 |
| Portal page | As a partner, I do all of this on the portal page, so that I need no API client | must-have | 1 |
| Proof on the whole system | As an operator, I see a partner find and repair a failed delivery with no help | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All six | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| partner-portal | service | existing | Read attempts from Svix, and ask Svix to send again |
| api-events | library | existing | Hold one example in each event schema |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Svix attempts | Svix server | partner-portal, through the Svix API only |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| partner | `partner-portal` | Four calls for each endpoint | Attempts, retry, replay, and test |
| `partner-portal` | Svix server | The `svix` SDK | List attempts, resend, recover, and send an example |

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
- The attempts of one endpoint, with filter and pages.
- Retry of one message, replay of failed messages from a date, and a test event.
- The page for all four.

### Out of Scope
- A replay of events that arrived. The partner can retry each one.
- The event payload in the log. The partner site shows it.

### Deferred
- An alarm for a failing endpoint. Blocked until row 26 adds alarms.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Isolation | Zero attempts of another partner in any reply | A test with a foreign endpoint id on each route |
| Log latency | A page of 20 attempts under 500 ms at p95 | A system test on real Svix |

## Constraints and Assumptions

### Constraints
- No new dependency and no database.
- The portal calls only operations that the Svix API holds.

### Assumptions
- Svix keeps attempts for at least 14 days. Impact if wrong: the log is shorter, and a replay reaches fewer events.

## Scenario Paths

**Happy path:** a partner opens the log of an endpoint, sees a failed attempt with status 500, and retries it.

**First-run path:** a partner registers its first endpoint and sends a test event to it.

**Error / sad path:** a partner retries a message for a disabled endpoint and gets 409.

**Cross-session continuity:** a partner signs in the day after an outage and replays every failed event since it began.

## Acceptance Criteria

- [ ] AC-1: A partner reads the attempts of its own endpoint, with status, response, and event type.
- [ ] AC-2: A partner retries one message at one endpoint.
- [ ] AC-3: A partner replays the failed messages of one endpoint from a date.
- [ ] AC-4: A partner sends a test event that passes the schema check of its receiver.
- [ ] AC-5: The portal page does all four.
- [ ] AC-6: On the whole system, a partner finds and repairs a failed delivery on the page.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- Every entry: leave. None covers this gap.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 6 points.
