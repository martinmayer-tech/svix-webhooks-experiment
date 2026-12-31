---
title: "Feature Brief - Partner data isolation"
summary: "Each customer and order belongs to one partner, and only that partner reads it or gets its events."
status: "approved"
version: "0.21.0"
---
# Feature Brief - Partner data isolation

**Feature ID:** 0000063-partner-data-isolation

> The agent drafted this brief from roadmap row 22 and `plan/north-star.md`.

## Business Goal

The north star asks for a partner that sees only its own data. Today each partner gets the customer and order events of every other one.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Owned records | As an operator, I name the partner that each customer belongs to, so that its orders belong to that partner too | must-have | 1 |
| Partner keys | As a partner, I call the API with my own key, so that only I see my customers and orders | must-have | 1 |
| Safe key settings | As an operator, I get a clear refusal to start when a key names no partner or two callers share it | must-have | 1 |
| Owned events | As an integrator, I read the owner from each customer and order event, so that no consumer has to guess it | must-have | 1 |
| Routed dispatch | As a partner, I know that my customer and order events reach my endpoints only | must-have | 1 |
| Proof with two partners | As an operator, I see two partners run side by side on the whole system with no shared customer or order | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All six | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| core-api | service | existing | Own the partner of each customer and order, and limit each partner key |
| api-events | library | existing | Require the partner in each customer and order event |
| webhook-dispatcher | service | existing | Send an owned event to its partner only |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| In-memory customers and orders | core-api | none |
| Svix messages | webhook-dispatcher | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| operator | `core-api` | Customer create | One more field, `partnerId` |
| partner | `core-api` | Every route | A partner key in `x-api-key` |
| `core-api` | `webhook-dispatcher` | EventBridge and SQS | One more event field, `partnerId` |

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
- `partnerId` on customers, orders, and their events.
- Partner keys, with their settings.
- Dispatch of an owned event to one partner.

### Out of Scope
- Products and categories of one partner. They form a shared catalogue, and every partner gets their events.
- A move of a customer from one partner to another.

### Deferred
- API keys that the portal makes. Blocked until a partner needs a key with no restart. An operator sets the keys until then.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Isolation | Zero customer or order events at another partner | The end-to-end suite with two partners |
| Dispatch cost | One Svix message for each owned event, whatever the partner count | A unit test |

## Constraints and Assumptions

### Constraints
- No new dependency and no database.
- The dispatcher fails closed. An event with no owner reaches nobody.

### Assumptions
- `core-api` cannot check that a partner exists, because the portal owns partners. Impact if wrong: the events of a mistyped partner reach nobody, and the log says so.

## Scenario Paths

**Happy path:** a partner creates a customer and an order with its key, and its endpoint gets both events.

**First-run path:** an operator onboards a partner in the portal, adds a key for it, and starts `core-api`.

**Error / sad path:** a partner reads the order of another partner and gets 404.

**Cross-session continuity:** `core-api` restarts with unsent events in its outbox, and each one still names its partner.

## Acceptance Criteria

- [ ] AC-1: Each customer and order names its partner, and no partner changes it.
- [ ] AC-2: A partner key reads and writes the customers and orders of its partner only.
- [ ] AC-3: A bad key setting stops the start and shows no key.
- [ ] AC-4: Each customer and order event names its partner, or fails its schema.
- [ ] AC-5: An owned event makes one Svix message, at its partner.
- [ ] AC-6: With two partners on the whole system, neither gets an event of the other.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- Every entry: leave. None covers this gap.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 7 points.
