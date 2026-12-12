---
title: "Feature Brief - Svix webhook dispatch from EventBridge"
summary: "A dispatcher reads core-api events from an SQS queue behind EventBridge and sends each one to Svix."
status: "approved"
version: "0.4.0"
---
# Feature Brief - Svix webhook dispatch from EventBridge

**Feature ID:** 0000021-svix-webhook-dispatch

> The agent drafted this brief from roadmap row 4, backlog 0000009, and `plan/north-star.md`.

## Business Goal

The north star asks the team to prove Svix for partner webhooks. Each `core-api` change now reaches Amazon EventBridge as a typed event. This feature moves each event from EventBridge into Svix. Svix then delivers it to every partner endpoint.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Event type registry | As a partner, I see the 11 event types and their schemas in Svix, so that I can choose what to receive | must-have | 1 |
| Queue consumer | As the platform, I read each EventBridge event from an SQS queue, so that no event needs a public endpoint | must-have | 1 |
| Svix sender | As a partner, I get one Svix message for each `core-api` change, so that my endpoints receive webhooks | must-have | 1 |
| Local run | As a developer, I run the dispatcher with a local Svix server and no AWS access, so that CI proves the flow | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | Every acceptance criterion passes in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `webhook-dispatcher` | microservice | new | Registers the event types in Svix, reads the SQS queue, and sends each event to every Svix application |
| `api-events` | library | existing | Supplies the 11 schemas and the validator |
| `core-api` | microservice | existing | No change. It publishes the events |
| Svix server | external service | new | Stores applications, event types, and messages in its PostgreSQL, and delivers webhooks |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Svix PostgreSQL | Svix server | none. The dispatcher writes only through the Svix API |
| SQS queue | AWS (the dispatcher reads and deletes) | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Amazon EventBridge | Amazon SQS | Rule with an SQS target | EventBridge event envelope |
| `webhook-dispatcher` | Amazon SQS | AWS SDK `ReceiveMessage`, `DeleteMessage` | EventBridge event envelope |
| `webhook-dispatcher` | Svix server | `svix` SDK over HTTP | Svix API v1 |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 6 |
| Runtime | Node 22 |
| Framework | Fastify 5, for the health route |
| Frontend | none |
| Database | PostgreSQL 16, for Svix only |
| ORM | none |
| Testing | Vitest for unit tests, Playwright Test 1.63.0 for system API tests |
| IaC | none. The Mac guide holds AWS CLI steps and a Compose file for Svix |
| Cloud | AWS: Amazon EventBridge and Amazon SQS |
| Compute | local Node process |
| CI | GitHub Actions, with PostgreSQL and Svix server as service containers |
| Build target | local |

## Scope Boundaries

### In Scope
- A new `src/webhook-dispatcher` service.
- Event type upsert at start, with each type's JSON Schema.
- SQS long polling, Svix send to every application, and delete on success.
- Settings, a health route, and a start that stops on a bad setting.
- A test fake for EventBridge and SQS, and a real Svix server in system tests and CI.
- Mac run guide steps for the queue, the rule, and Svix.

### Out of Scope
- Partner applications and endpoints with auth options. Roadmap row 5.
- The partner receiver, BFF, and site. Roadmap row 6.
- Tracing. Roadmap row 7.
- Infrastructure as code for the queue and the rule.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Dispatch delay | p95 under 2 s from SQS enqueue to Svix message | 50 events in a system test |
| Security | No Svix token or AWS credential in the repo, and no payload in the logs | Review and a unit test |

## Constraints and Assumptions

### Constraints
- EventBridge carries the events, not Kafka.
- Svix needs PostgreSQL. No other database.
- `ReceiveMessage` returns at most 10 messages per call.

### Assumptions
- A local HTTP fake of the SQS JSON protocol is close enough for CI. The Mac check against a real queue confirms it.
- Svix server v1.105.0 accepts the `svix` 2.11.2 SDK calls.

## Scenario Paths

**Happy path:**

> A partner places an order. `core-api` publishes `order.created`. The dispatcher reads it from the queue and sends it to each Svix application. Svix lists one `order.created` message for each.

**First-run path:**

> Svix holds no event types and no applications. The dispatcher registers the 11 types at start. With no application, it sends nothing and deletes the message.

**Error / sad path:**

> Svix is down. The dispatcher keeps the message, and SQS returns it after the visibility timeout. After 5 receives, the redrive policy moves it to the dead-letter queue.

**Cross-session continuity:**

> SQS and Svix hold all state. A dispatcher restart resumes from the queue. A repeat send gets a 409 from Svix and counts as sent.

## Acceptance Criteria

- [ ] AC-1: At start the dispatcher creates or updates the 11 event types in Svix, each with its JSON Schema from `api-events`.
- [ ] AC-2: For each queued event, the dispatcher creates one Svix message in every application. Event type is `Detail.type`, event id is `Detail.id`, and payload is `Detail`.
- [ ] AC-3: A second copy of an event creates no second message. The dispatcher treats Svix 409 as sent.
- [ ] AC-4: The dispatcher deletes a message only after every application send succeeds. A failed send leaves it on the queue.
- [ ] AC-5: The dispatcher logs and deletes a message whose Detail fails its schema. Logs never hold a payload.
- [ ] AC-6: A missing or bad setting stops the start with exit code 1 and names the variable. `GET /health` returns 200.
- [ ] AC-7: A system test drives a `core-api` write through a fake EventBridge and SQS into a real Svix server.
- [ ] AC-8: `docs/mac-run-guide.md` lists the checks against a real queue, rule, and Svix server.
