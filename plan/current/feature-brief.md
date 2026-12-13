---
title: "Feature Brief - Partner receiver and BFF"
summary: "A per-partner receiver checks and keeps each Svix delivery, and a BFF serves what arrived."
status: "draft"
version: "0.6.0"
---
# Feature Brief - Partner receiver and BFF

**Feature ID:** 0000023-partner-receiver-bff-site

> The agent drafted this brief from roadmap row 6, `plan/north-star.md`, and backlog entry 0000013.

## Business Goal

The north star asks for a receiving API and a BFF for each partner. Row 5 lets a partner register an endpoint with an auth option, but no partner service yet receives a webhook. This row proves that a partner can check each delivery, keep it, and read it back through a BFF.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Receiver settings and health | As a partner, I start the receiver with my endpoint secret and auth option, so that it accepts only my own deliveries | must-have | 1 |
| Verified receipt | As a partner, I receive each Svix delivery with its auth header and signature checked, so that no forged call lands in my store | must-have | 1 |
| Repeat and schema checks | As a partner, I keep each message once and check it against its event schema, so that retries and bad payloads leave no wrong record | must-have | 1 |
| Event read API | As a partner, I read stored events with a read token, so that only my BFF reads them | must-have | 1 |
| BFF views | As a partner, I read events and a summary from the BFF, so that a site can show them | must-have | 1 |
| System flow | As a partner, I get a Svix message through my registered endpoint into my receiver and BFF, so that the whole path is proven | must-have | 1 |
| Mac check | As a partner, I follow the Mac guide to run the receiver and BFF against Compose Svix, so that the cloud gaps get checked | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All seven | CI passes and P3 accepts the build |

The partner site moved to roadmap row 0000041-partner-site. Row 6 came to 10 points against the 8-point budget.

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `partner-receiver` | microservice | new | Checks the auth header, the Svix signature, and the event schema of each delivery. Keeps each message once in memory. Serves a read API to the BFF |
| `partner-bff` | microservice | new | Reads the receiver API with the read token. Serves event views and a summary for a site |
| `api-events` | component-pack | existing | Supplies `validateEvent` and `EVENT_TYPES`. No change |
| `partner-portal` | microservice | existing | Registers the endpoint and returns its signing secret. No change |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Received events, in memory | `partner-receiver` | `partner-bff`, read only through the receiver API |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Svix server | `partner-receiver` | REST (webhook POST) | Standard Webhooks headers, the endpoint auth header, and the event payload |
| `partner-bff` | `partner-receiver` | REST | `GET /v1/events` and `GET /v1/events/{id}` with `Authorization: Bearer {read token}` |
| A site | `partner-bff` | REST | `GET /v1/webhooks`, `GET /v1/webhooks/{id}`, and `GET /v1/summary` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Frontend | none |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | none |
| Cloud | none in this row |
| Compute | local Node processes |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- The `partner-receiver` and `partner-bff` services, their contracts, and their docs.
- Unit tests, and system tests against a real Svix server.
- The CI change and the Mac guide section.

### Out of Scope
- The partner site. Row 0000041 builds it.
- Tracing. Row 8 adds it.
- Persistent storage. The north star allows no database.
- User sign-in on the BFF.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Receipt latency | p95 under 50 ms | 200 signed deliveries sent straight to the receiver |
| Delivery delay | p95 under 2 s | 20 Svix messages, from the send to the stored event |
| BFF read latency | p95 under 100 ms | 100 list calls with 1000 events stored |
| Security | No secret or token in a log line or a BFF reply | A unit test and a system test |

## Constraints and Assumptions

### Constraints
- No database besides Svix's. The receiver keeps events in memory.
- Svix sends the endpoint headers from ADR-0018 and signs each delivery with the endpoint secret.
- Svix delivers to loopback only with the CI allowlist from ADR-0019.

### Assumptions
- The Svix `Webhook.verify` in SDK 2.11.2 needs the raw body bytes. Impact if wrong: the signature check fails on a parsed body.
- Svix retries a delivery after a non-2xx reply. Impact if wrong: a repeat test needs another trigger.

## Scenario Paths

**Happy path:** A partner registers an endpoint in the portal that points at its receiver. Svix delivers a message. The receiver checks the auth header, the signature, and the schema, then keeps the event. The BFF lists it.

**First-run path:** The receiver starts with an empty store. The BFF summary shows zero counts and the list is empty.

**Error / sad path:** A wrong auth header or signature gets 401 and stores nothing. A payload that breaks its schema gets 400. A repeat `svix-id` gets 204 and stores nothing new. A receiver outage makes the BFF reply 502.

**Cross-session continuity:** A receiver restart empties the store. Svix still holds each message and can resend it.

## Acceptance Criteria

- [ ] AC-1: A missing or bad receiver setting stops the start with exit code 1 and names the variable. `GET /health` returns 200 on both services.
- [ ] AC-2: The receiver accepts a delivery only with its configured auth header: none, Bearer, API key, or Basic. Any other gets 401 and stores nothing.
- [ ] AC-3: The receiver accepts a delivery only with a valid Svix signature and a timestamp inside 5 minutes. Any other gets 401 and stores nothing.
- [ ] AC-4: A repeat `svix-id` gets 204 and leaves one stored event.
- [ ] AC-5: A payload that breaks its event schema gets 400 and stores nothing.
- [ ] AC-6: `GET /v1/events` on the receiver needs the read token. It lists events newest first, filters by event type, and pages with a cursor.
- [ ] AC-7: The BFF lists, reads, and summarises events from the receiver. It replies 502 when the receiver fails, and holds no token in a reply.
- [ ] AC-8: A system test sends Svix messages to a partner with one endpoint per auth option. Each receiver keeps each message once, and the BFF lists them.
- [ ] AC-9: No log line holds a secret, a token, or a payload body.
- [ ] AC-10: `docs/mac-run-guide.md` lists the receiver and BFF checks for the Mac.
