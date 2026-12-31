---
title: "Feature Brief - Partner kit"
summary: "A public developer page with a quick start, an event catalogue, and receivers that check signatures."
status: "approved"
version: "0.27.0"
---
# Feature Brief - Partner kit

**Feature ID:** 0000068-partner-kit

> The agent drafted this brief from roadmap row 28 and `plan/north-star.md`.

## Business Goal

The north star asks for one real partner that works alone. Today a partner gets a token and a form. Nothing tells its developer how to check a signature, what an event holds, or what happens after a failure.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Quick start | As a partner developer, I follow one page to my first verified webhook, so that I need no help from the operator | must-have | 1 |
| Samples | As a partner developer, I run a receiver in my own language, so that I start from a correct signature check | must-have | 1 |
| Event catalogue | As a partner developer, I see each event with its fields and an example, so that I can plan my code | must-have | 1 |
| Invite | As an operator, I follow a guide to invite a partner that runs its own receiver | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| partner-portal | microservice | existing | Serve the developer page, the schemas, and the samples |
| api-events | library | existing | Own the schemas and the examples that the page shows |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Event schemas | api-events | partner-portal reads them |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Partner developer | partner-portal | HTTPS, with no token | `src/partner-portal/openapi.yaml` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript. The samples use Node, Python, PHP, and Java |
| Runtime | Node 22 |
| Framework | Fastify |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | none |
| Cloud | none |
| Compute | none |
| CI | GitHub Actions |
| Build target | the portal image |

## Scope Boundaries

### In Scope
- One public page at `/developers`, made from the schemas.
- Four receivers with no package to install.
- One known signature that a partner can test its own code with.
- Steps for the operator who invites a partner.

### Out of Scope
- A client library. Svix publishes libraries for many languages.
- A tunnel service of our own.
- Partner self sign-up.

### Deferred
- none

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Time to the first verified webhook | 15 minutes | A fresh agent follows the page alone, and the clock runs |
| Sample correctness | Each sample refuses every bad signature | One set of cases runs against all four samples |

## Constraints and Assumptions

### Constraints
- The page needs no token, and it holds no secret and no partner data.
- The strict content security policy of the portal stays.

### Assumptions
- A partner can give its receiver a public HTTPS address. Impact if wrong: the quick start stops at that step.

## Scenario Paths

**Happy path:** a developer downloads a sample, registers its address, and sends a test event. The sample prints that the signature is right.

**First-run path:** the operator sends the token and the address of the page.

**Error / sad path:** the secret is wrong. The sample says so, the delivery log shows 401, and the page names the cause.

**Cross-session continuity:** the partner comes back later for the catalogue. The page needs no sign-in.

## Acceptance Criteria

- [ ] AC-1: The page shows every event type with its fields, its example, and its schema.
- [ ] AC-2: Each sample accepts a real Svix delivery, and refuses a wrong, old, or altered one.
- [ ] AC-3: The steps of the page alone lead to a verified webhook within 15 minutes.

## Environment

- Node, Python, PHP, and Java for the sample tests.

## Backlog pickup

- Every entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 7 points: 3 for the page, 3 for the samples, and 1 for the invite steps.
