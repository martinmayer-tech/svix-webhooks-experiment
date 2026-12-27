---
title: "Feature Brief - BFF sign-in and host check"
summary: "A partner signs in on the site before it shows any webhook. The BFF refuses a caller with no token, and a request for a foreign host name."
status: "approved"
version: "0.16.0"
---
# Feature Brief - BFF sign-in and host check

**Feature ID:** 0000058-bff-sign-in

> The agent drafted this brief from roadmap row 17, `plan/north-star.md`, and backlog entry 0000042.

## Business Goal

The north star asks for a system that is ready for a first real partner. Today anyone who can reach a BFF reads that partner's events, names and emails included. A sign-in and a `Host` check close both ways in.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| BFF token check | As a partner, I know that only a caller with my sign-in token can read my webhooks, so that my customers' data stays private | must-have | 1 |
| Host check | As a partner, I know that a hostile web page can't reach my BFF through its own host name, so that nothing leaks | must-have | 1 |
| Site sign-in | As a partner user, I sign in and out on the site, so that I control who sees my webhooks on this screen | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All three | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `partner-bff` | service | existing | Checks the token and the `Host` header, and answers the CORS preflight |
| `partner-site` | service | existing | Shows a sign-in form, and sends the token with each BFF call |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Failure counts, in memory | `partner-bff` | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| The site page | `partner-bff` | REST | `src/partner-bff/openapi.yaml` gains the bearer scheme, 401, and 421 |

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
- One sign-in token per BFF, its check, and its failure limit.
- An allowlist of host names.
- The sign-in form, sign-out, and the messages for a wrong token and for too many tries.

### Out of Scope
- Named users, passwords, roles, and a password reset.
- A sign-in for the partner site's own files. They hold no partner data.

### Deferred
- Single sign-on. Blocked until a partner names its identity provider.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Guess rate | At most 20 wrong tokens judged per address per minute | A unit test and a live check |
| Token exposure | No token in a log line, a URL, a reply, or browser storage | Unit and system tests |
| Page load | First rows p95 stays within the REQ-605 target | The existing system spec |

## Constraints and Assumptions

### Constraints
- No database, so no user store.
- No new dependency.

### Assumptions
- The people at one partner may share one token. Impact if wrong: the partner needs named users, which needs an identity provider.
- The token crosses loopback only until row 18 adds TLS. Impact if wrong: a network reader could take it.

## Scenario Paths

**Happy path:** a partner user opens the site, pastes the sign-in token, and sees the summary and the rows.

**First-run path:** an operator starts the BFF with no `BFF_SIGN_IN_TOKEN`. The start stops and names the variable.

**Error / sad path:** a user pastes a wrong token. The page shows no data and says that the token is not right. After 20 tries it says how long to wait.

**Cross-session continuity:** the page keeps the token in memory only. A reload asks for it again.

## Acceptance Criteria

- [ ] AC-1: Each `/v1` route answers 401 `UNAUTHORIZED` to a missing or wrong token, and makes no receiver call.
- [ ] AC-2: After 20 wrong tokens from one address, the next try gets 429, even with the right token.
- [ ] AC-3: A request for a host name outside the allowlist gets 421 `MISDIRECTED_REQUEST`, and makes no receiver call.
- [ ] AC-4: The site shows no webhook, count, or payload before sign-in, after sign-out, or after a 401.
- [ ] AC-5: No log line, URL, reply, or browser store holds the token.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000042 S-001: pulled in. The rest of the entry stays.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 6 points.
