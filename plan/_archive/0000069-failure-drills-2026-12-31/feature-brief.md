---
title: "Feature Brief - Failure drills"
summary: "Each part stops under load at 1,000 partners, and no event is lost."
status: "approved"
version: "0.28.0"
---
# Feature Brief - Failure drills

**Feature ID:** 0000069-failure-drills

> The agent drafted this brief from roadmap row 29 and `plan/north-star.md`.

## Business Goal

The north star asks for one real partner on a hosted service. That partner must be able to trust the webhooks. A trial drill lost 46 of 143 events, and no alarm or queue showed it.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Kept events | As an operator, I find each event that the dispatcher refuses, so that I can repair the cause and send it on | must-have | 1 |
| True delivery | As a partner, I get each event even when Svix stops in the middle of it | must-have | 1 |
| Archive | As an operator, I send the events of a period again after the queue store fails | must-have | 1 |
| Drill | As an operator, I know what the system carries and what each stop does | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| webhook-dispatcher | microservice | existing | Keep refused events, and repair stored messages that Svix never sent |
| aws-hosting | infrastructure | existing | Archive the events, and run the drill |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Event archive on the bus | aws-hosting | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| webhook-dispatcher | Svix | HTTP | The endpoint state and the resend of one message |
| Operator | Amazon EventBridge | AWS CLI | A replay of the archive |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | CloudFormation |
| Cloud | AWS |
| Compute | AWS Fargate |
| CI | GitHub Actions |
| Build target | the dispatcher image |

## Scope Boundaries

### In Scope
- The dispatcher keeps an event that it refuses, and one whose partner has no application.
- The dispatcher checks each 409 against the state of the message.
- An archive on the bus, and the steps that replay it.
- A drill with 1,000 partners that stops each part under load.
- The measured capacity in the docs.

### Out of Scope
- A second Valkey node or a second hub task.
- A load test on AWS.

### Deferred
- none

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Lost events | 0 of the accepted writes | The drill counts each event at each partner |
| Partners | 1,000, with one endpoint each | The drill |

## Constraints and Assumptions

### Constraints
- A partner can get an event twice, with the same `svix-id`. It never misses one.

### Assumptions
- The cloud machine is larger than the AWS tasks. Impact if wrong: the capacity on AWS is lower than the docs say, so the docs name the machine.

## Scenario Paths

**Happy path:** a service stops and starts, and each partner gets each event with no action.

**First-run path:** the deploy creates the archive with the bus.

**Error / sad path:** the queue store loses its content. The operator replays the archive for that period, and the dispatcher sends what is missing.

**Cross-session continuity:** the archive and the dead-letter queue keep events for 14 days.

## Acceptance Criteria

- [ ] AC-1: An event that the dispatcher refuses ends in the dead-letter queue, and the redrive steps send it.
- [ ] AC-2: With 1,000 partners, each part stops under load, and each accepted write reaches each partner.
- [ ] AC-3: The docs state the capacity and what each stop does.

## Environment

- Docker, for the containers of the drill.

## Backlog pickup

- Every entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points: 1 for kept events, 3 for the repair, 1 for the archive, and 3 for the drill and docs.
