---
title: "Feature Brief - Endpoint control"
summary: "A partner changes an endpoint, rotates its signing secret, and turns it back on."
status: "approved"
version: "0.23.0"
---
# Feature Brief - Endpoint control

**Feature ID:** 0000065-endpoint-control

> The agent drafted this brief from roadmap row 24 and `plan/north-star.md`.

## Business Goal

The north star asks for a partner that can fix a failed delivery alone. Today a partner with a moved receiver, a leaked secret, or a disabled endpoint must delete the endpoint and register it again.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Change | As a partner, I change the URL, description, and event types of an endpoint, so that I move my receiver with no new registration | must-have | 1 |
| Rotate | As a partner, I replace the signing secret, so that a leaked secret stops being useful and no delivery fails | must-have | 1 |
| Turn on | As a partner, I turn a disabled endpoint back on, so that its webhooks start again | must-have | 1 |
| Portal page | As a partner, I do all of this on the portal page, so that I need no API client | must-have | 1 |
| Proof on the whole system | As an operator, I see a partner rotate a secret and move a receiver with no lost event | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| partner-portal | service | existing | Check each change and pass it to Svix |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Svix endpoints and secrets | Svix server | partner-portal, through the Svix API only |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| partner | `partner-portal` | Three calls for each endpoint | Change, rotate, and enable |
| `partner-portal` | Svix server | The `svix` SDK | Patch an endpoint, rotate a secret, and read header names |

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
- A change of the URL, description, event types, and auth option in one call.
- Rotation of the signing secret, with 24 hours of overlap.
- Turning a disabled endpoint back on.
- The page for all three, and the signing secret on the page.

### Out of Scope
- A partner that turns its own endpoint off. Svix would drop each event of that time.
- A secret that the partner chooses. Svix makes a stronger one.

### Deferred
- Events that Svix published while an endpoint was off. Blocked until Svix offers a call that sends them.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Isolation | Zero changes to an endpoint of another partner | A test with a foreign endpoint id on each route |
| Rotation | Zero deliveries refused by a receiver that still holds the old secret | An end-to-end test on real Svix |

## Constraints and Assumptions

### Constraints
- No new dependency and no database.
- The portal never returns a stored auth secret (ADR-0018).

### Assumptions
- Svix signs with the old key for 24 hours after a rotation. Impact if wrong: a slow partner refuses deliveries.

## Scenario Paths

**Happy path:** a partner moves its receiver, changes the URL on the page, and the next event reaches the new address.

**First-run path:** a partner registers its first endpoint and reads the signing secret on the page.

**Error / sad path:** a partner changes the URL of an endpoint with an auth option and sends no auth. The reply is 400 and names `auth`.

**Cross-session continuity:** a partner rotates a secret and updates its receiver the same day. Both secrets work in between.

## Acceptance Criteria

- [ ] AC-1: A partner changes the URL, description, and event types of its own endpoint.
- [ ] AC-2: No change sends a stored auth secret to a new URL.
- [ ] AC-3: A partner rotates the signing secret, and the old one works for 24 hours.
- [ ] AC-4: A partner turns a disabled endpoint back on.
- [ ] AC-5: The portal page does all three and shows the signing secret.
- [ ] AC-6: On the whole system, a rotation and a move lose no event.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.

## Backlog pickup

- Every entry: leave. None covers this gap.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 6 points.
