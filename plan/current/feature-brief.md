---
title: "Feature Brief - Rate limits on the public APIs"
summary: "Four public services refuse a caller that sends too many requests or too many wrong credentials, with a 429 in the contract."
status: "approved"
version: "0.15.0"
---
# Feature Brief - Rate limits on the public APIs

**Feature ID:** 0000057-rate-limits

> The agent drafted this brief from roadmap row 16, `plan/north-star.md`, and backlog entries 0000029, 0000040, and 0000042.

## Business Goal

The north star now asks for a system that is ready for a first real partner. Today a caller can guess credentials at 10,000 tries a second, and each fake portal token costs one Svix read. Rate limits bound both.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Request limit | As an operator, I see one caller stopped at a set request rate, so that it cannot use up the service for the others | must-have | 1 |
| Failed auth limit | As an operator, I see an address refused after repeated wrong credentials, so that nobody can guess a key | must-have | 1 |
| Clear refusal | As a partner developer, I get a 429 with a code and a wait time, so that my client can retry at the right moment | must-have | 1 |
| Settings | As an operator, I set both limits per service, so that I can match them to real traffic | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | service | existing | Limits requests per address and per key, and failed key checks per address |
| `partner-portal` | service | existing | Limits requests per address and per partner, and failed token checks per address |
| `partner-bff` | service | existing | Limits requests per address |
| `partner-receiver` | service | existing | Limits failed auth and failed signatures per address. Never limits a valid delivery |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Request counts, in memory | Each service owns its own | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Any client | The four services | REST | Each service's `openapi.yaml` gains a 429 reply |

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
- One limiter module, copied into each of the four services.
- The 429 reply, its `Retry-After` header, and its place in each contract.
- Two settings per service, with their checks and docs.

### Out of Scope
- The dispatcher and the partner site. The dispatcher serves only `/health`. The site serves static files.
- Counts shared between instances of one service.

### Deferred
- Trust in a proxy's `X-Forwarded-For`. Blocked until a deployment puts a proxy in front of a service.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Guess rate | At most 20 wrong credentials judged per address per minute | Unit and system tests |
| Memory | At most 10,000 tracked callers per limit | A unit test with 20,000 addresses |
| Cost | `core-api` read p95 stays under 100 ms | The existing system specs |

## Constraints and Assumptions

### Constraints
- No database besides Svix's, so counts live in memory.
- No new dependency unless it beats a small module.
- A valid Svix delivery never gets a 429.

### Assumptions
- One instance of each service runs. Impact if wrong: each instance counts on its own, so the real limit grows with the instance count.
- Callers reach each service with no proxy between. Impact if wrong: all callers share one address and one count.

## Scenario Paths

**Happy path:** a partner's client sends 100 requests in a minute with a valid key. Every reply is the normal one.

**First-run path:** a service starts with no limit settings. The defaults of 600 requests and 20 failures per minute apply.

**Error / sad path:** an address sends 20 wrong keys. The next try gets 429 with `Retry-After`, even with the right key. After the window ends, the right key works.

**Cross-session continuity:** a restart clears every count. A caller then starts a fresh window.

## Acceptance Criteria

- [ ] AC-1: Request 601 from one address in one window gets 429 `RATE_LIMITED` with `Retry-After`, in `core-api`, the portal, and the BFF.
- [ ] AC-2: After 20 wrong credentials from one address, the next try gets 429, and the service judges no credential. The portal makes no Svix read.
- [ ] AC-3: A valid delivery to the receiver never gets a 429 for the request rate.
- [ ] AC-4: Each contract lists the 429 on every operation that can send it.
- [ ] AC-5: A bad limit setting stops the start with a message that names the variable.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000029: pulled in.
- 0000040 S-002 and 0000042 S-005: pulled in. The rest of each entry stays for rows 17, 18, and 21.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 6 points.
