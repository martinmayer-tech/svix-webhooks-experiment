---
title: "Feature Brief - Portal endpoint safety"
summary: "The portal refuses names that point inside, marks a disabled endpoint, and keeps a working token through a fault."
status: "approved"
version: "0.20.0"
---
# Feature Brief - Portal endpoint safety

**Feature ID:** 0000062-portal-endpoint-safety

> The agent drafted this brief from roadmap row 21, `plan/north-star.md`, and backlog entries 0000040, 0000053, and 0000056.

## Business Goal

The north star asks for a system that is ready for a first real partner. That partner chooses the URLs that Svix calls, and holds a token that must keep working.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Public hosts | As an operator, I know that no partner can register a name that points inside my network, so that Svix is not the only guard | must-have | 1 |
| Clean input | As a partner, I get a clear error for text or a header name that Svix refuses, so that I can fix it | must-have | 1 |
| Safe reissue | As an operator, I can reissue a token during a Svix fault, so that the partner always holds a token that works | must-have | 1 |
| Disabled mark | As a partner, I see which of my endpoints get no webhooks, so that I can replace them | must-have | 1 |
| Bounded undo | As an operator, I know that a Svix outage cannot fill the memory of the portal | must-have | 1 |
| Safe replies | As a partner, I know that no cache keeps my token or signing secret | must-have | 1 |
| Quiet logs | As an operator, I find no partner input in a request log line, and a line for each odd router error | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All seven | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| partner-portal | service | existing | Hold the host lookup, the staged token, the disabled mark, and the undo cap |
| partner-bff | service | existing | Log the route template |
| webhook-dispatcher | service | existing | Log each odd router error |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Partner application metadata in Svix | partner-portal | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `partner-portal` | DNS | A and AAAA queries | none |
| operator | `partner-portal` | Token reissue | One more reply field |
| partner | `partner-portal` | Endpoint view | One more reply field |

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
- A DNS check of each endpoint host, with its own switch for private hosts.
- A two-step token reissue.
- The disabled mark, the undo cap, the reply headers, the input rules, and the log lines.

### Out of Scope
- A second check of an endpoint that the portal stored before this run. Svix refuses a private address at send time.
- A button that enables an endpoint again. A partner deletes it and registers another.

### Deferred
- One deadline for a whole stop, and stale numbers on the site. Blocked until a real deployment shows a need. A backlog entry holds both.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Host lookup | At most 3 s for each registration | A unit test with a DNS server that never answers |
| Open undos | At most 500 | A unit test |

## Constraints and Assumptions

### Constraints
- No new dependency.
- Svix stays the only store (ADR-0018).

### Assumptions
- The portal can reach a DNS server that knows public names. Impact if wrong: each registration gets 400.

## Scenario Paths

**Happy path:** a partner registers `https://hooks.example.com/`, its addresses are public, and the endpoint appears in the list.

**First-run path:** a local run sets both switches and registers a loopback receiver.

**Error / sad path:** a name points to `10.0.0.5`, and the partner gets 400 that names `url`.

**Cross-session continuity:** Svix loses the reply of a reissue, the portal restarts, and the old token still works.

## Acceptance Criteria

- [x] AC-1: The portal refuses a host with any private address, or with none.
- [x] AC-2: A failed reissue never leaves a partner without a token that works.
- [x] AC-3: The endpoint list and the page mark a disabled endpoint.
- [x] AC-4: The portal holds at most 500 open undos.
- [x] AC-5: A secret reply carries `no-store`, and no portal or BFF request line holds the raw path.
- [x] AC-6: Text and header names that Svix refuses get 400.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000040 and 0000053: pulled in whole.
- 0000056: pulled in, apart from the stop deadline, the 10 s change, and the site numbers. A smaller entry keeps those.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 7 points.
