---
title: "Feature Brief - Operations"
summary: "Alarms, a dashboard, a way back from the dead-letter queue, and traces that no caller can hide."
status: "approved"
version: "0.26.0"
---
# Feature Brief - Operations

**Feature ID:** 0000067-operations

> The agent drafted this brief from roadmap row 27 and `plan/north-star.md`.

## Business Goal

The north star asks for one real partner on a hosted AWS service. The system runs there now, and nobody hears when it stops. Stuck events wait in a queue that no guide empties. A caller can also hide its requests from tracing.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Alarms | As an operator, I get an email when events stop, get lost, or wait too long, so that I act before the partner asks | must-have | 1 |
| Dashboard | As an operator, I see the health of the whole system on one page, so that I find the faulty part | must-have | 1 |
| Redrive | As an operator, I send stuck events back once the fault is gone, so that the partner gets each one | must-have | 1 |
| Trace trust | As an operator, I see each request in tracing, whatever its caller sends, so that nobody can hide | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| aws-hosting | infrastructure | existing | Hold the alarms, the log metrics, and the dashboard |
| tracing | library | existing | Decide which caller may continue a trace |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Dead-letter queue | aws-hosting | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Service logs | CloudWatch metrics | Log metric filters | The fixed log messages of each service |
| Alarms | the operator | Amazon SNS email | One topic for each system |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript and YAML |
| Runtime | Node 22 |
| Framework | none |
| Database | none |
| ORM | none |
| Testing | Vitest, Playwright, and `cfn-lint` |
| IaC | AWS CloudFormation |
| Cloud | AWS |
| Compute | Amazon ECS on AWS Fargate |
| CI | GitHub Actions |
| Build target | aws |

## Scope Boundaries

### In Scope
- Alarms with email, log metrics, and one dashboard.
- An operations guide with one section for each alarm, and the redrive steps.
- The trace rules, and the medium findings of backlog entry 0000045.

### Out of Scope
- A deploy to AWS. The human owns the account.
- A metrics SDK in the services.
- An alarm for each partner's own failed deliveries. The portal shows those (ADR-0055).

### Deferred
- A place for events that the dispatcher refuses. Blocked until row 29 (0000069-failure-drills).

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Lost event | An alarm on the first one | A unit test reads the alarm, and the system spec matches the log line |
| Quiet when healthy | Zero log alarms in a healthy run | The system spec |
| Stuck events | A redrive delivers each one once | The system spec |

## Constraints and Assumptions

### Constraints
- Amazon CloudWatch, and no other back end.
- No AWS call from CI or from this session.

### Assumptions
- The operator has an email address that takes AWS notices. Impact if wrong: nobody hears an alarm.

## Scenario Paths

**Happy path:** the database stops for 15 minutes. The operator gets an email, repairs it, and sends the stuck events back.

**First-run path:** AWS sends an email to confirm the address. The operator opens its link.

**Error / sad path:** the operator sends the same events back twice. The partner gets each one once.

**Cross-session continuity:** the dead-letter queue keeps an event for 14 days.

## Acceptance Criteria

- [ ] AC-1: An alarm goes to the operator when events stop, wait, or get lost, and a healthy run raises none.
- [ ] AC-2: A guide leads from each alarm to its repair, and stuck events reach the partner once.
- [ ] AC-3: No header of a caller from outside hides its request or joins it to another trace.

## Environment

- Docker, and `cfn-lint` 1.64.0. No AWS account.

## Backlog pickup

- 0000045: pull in. Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points: 3 for the alarms and the dashboard, 3 for the redrive and its guide, and 2 for tracing.
