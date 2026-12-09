---
title: "Feature Brief - API events on Amazon EventBridge"
summary: "Each core-api write publishes one of 11 typed events to Amazon EventBridge."
status: "approved"
version: "0.3.0"
---
# Feature Brief - API events on Amazon EventBridge

**Feature ID:** 0000020-eventbridge-api-events

> The agent drafted this brief from roadmap row 3 and `plan/north-star.md`.

## Business Goal

Partners get webhooks for changes in `core-api`. Each change must first reach an event bus as a typed event. The north star names Amazon EventBridge as that bus and asks for 11 event types, each with its own schema.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Event schemas | As a webhook consumer, I read one JSON Schema per event type, so that I can parse each payload | must-have | 1 |
| Event emission | As the platform, I emit one event for each `core-api` write, so that no change goes unseen | must-have | 1 |
| EventBridge publisher | As the platform, I send each event to an EventBridge bus and retry a failure, so that a short outage loses no event | must-have | 1 |
| Local run | As a developer, I run `core-api` with no AWS access, so that local work and CI need no cloud account | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | Every acceptance criterion passes in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `api-events` | library | new | Holds the 11 event schemas, their TypeScript types, and a validator |
| `core-api` | microservice | existing | Emits one event per write and publishes it to EventBridge |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| In-memory event outbox | `core-api` | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `core-api` | Amazon EventBridge | AWS SDK `PutEvents` | `src/api-events/schemas/` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 6 |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Frontend | none |
| Database | none |
| ORM | none |
| Testing | Vitest for unit tests, Playwright Test 1.63.0 for system API tests |
| IaC | none. The Mac guide holds AWS CLI steps |
| Cloud | AWS: Amazon EventBridge |
| Compute | local Node process |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- A new `src/api-events` package with 11 JSON Schemas, types, and a validator.
- An in-process outbox and an EventBridge publisher in `core-api`.
- `EVENTS_PUBLISHER`, `EVENT_BUS_NAME`, and `EVENTBRIDGE_ENDPOINT` settings.
- A local fake EventBridge endpoint for system tests.
- Mac run guide steps for a real bus.

### Out of Scope
- Svix and the dispatcher. Roadmap row 4.
- EventBridge rules, targets, archives, and the schema registry.
- Tracing. Roadmap row 7.
- A durable outbox. The north star allows in-memory data.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Latency | p95 under 100 ms for a 3-line order create with the publisher on | 200 sequential requests in a system test |
| Event delay | p95 under 2 s from write to `PutEvents` at the fake | 100 writes in a system test |
| Security | No AWS credential in the repo, and no event body in the logs | Review and a unit test |

## Constraints and Assumptions

### Constraints
- EventBridge carries the events, not Kafka.
- No database. The outbox lives in memory.
- `PutEvents` takes at most 10 entries per call.

### Assumptions
- A local HTTP fake that speaks the `PutEvents` JSON protocol is close enough for CI. The Mac check against a real bus confirms it.

## Scenario Paths

**Happy path:**

> A partner places an order. `core-api` returns 201. An `order.created` event then reaches the bus, and its Detail passes its schema.

**First-run path:**

> With `EVENTS_PUBLISHER` unset, `core-api` starts as before and publishes nothing.

**Error / sad path:**

> EventBridge rejects or times out. The API response still returns, and the outbox retries the failed entries with backoff.

**Cross-session continuity:**

> A restart loses queued events and all store data, per ADR-0004.

## Acceptance Criteria

- [ ] AC-1: `src/api-events` holds 11 JSON Schemas, one per event type, and a validator that accepts a valid event and rejects an invalid one.
- [ ] AC-2: Each of the 11 `core-api` writes emits exactly one event of the matching type. Its Detail passes the type's schema.
- [ ] AC-3: A refused write, such as a 409 or a 422, emits no event.
- [ ] AC-4: The publisher sends batches of at most 10 entries with Source `core-api` and DetailType set to the event type.
- [ ] AC-5: A failed call or a failed entry gets retried with backoff. The API response doesn't wait for EventBridge.
- [ ] AC-6: With `EVENTS_PUBLISHER` unset, `core-api` publishes nothing and starts with no AWS setting.
- [ ] AC-7: A system test reads the events at a local fake EventBridge endpoint.
- [ ] AC-8: `docs/mac-run-guide.md` lists the check against a real EventBridge bus.
