---
title: "Feature Brief - AWS infrastructure as code"
summary: "Three CloudFormation templates run the whole system for one partner on AWS."
status: "approved"
version: "0.25.0"
---
# Feature Brief - AWS infrastructure as code

**Feature ID:** 0000070-aws-infrastructure

> The agent drafted this brief from roadmap row 26 and `plan/north-star.md`.

## Business Goal

The north star asks for one real partner on a hosted AWS service. Six images exist, and nothing says how to run them on AWS. The human has the AWS account, so the templates must prove themselves without it as far as possible.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Templates | As an operator, I create the whole system from templates, so that no step in a console can go wrong | must-have | 1 |
| Start on a host | As an operator, I start each image with no certificate file of my own, so that the load balancer reaches it over TLS | must-have | 1 |
| Proof with no account | As an operator, I see the containers that the templates describe carry an event, so that a wrong setting shows before the deploy | must-have | 1 |
| Deploy guide | As an operator, I follow one guide from an empty account to a delivered webhook and back to an empty account | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| aws-hosting | infrastructure | new | Hold the templates, their checks, and the secret maker |
| service-images | tool | existing | Make a certificate when a container starts |
| core-api | service | existing | Keep the outbox guard on a local disk |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Outbox file on Amazon EFS | core-api | none |
| Svix PostgreSQL and the Svix queue in Valkey | Svix server | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Internet | load balancer | HTTPS | One host name for each public service |
| load balancer | containers | HTTPS with a certificate that the task makes | `/health` and the service contracts |
| partner stack | system stack | CloudFormation exports | The names that `system.yaml` exports |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript and YAML |
| Runtime | Node 22 |
| Framework | none |
| Database | PostgreSQL 16 for Svix only |
| ORM | none |
| Testing | Vitest, Playwright, and `cfn-lint` |
| IaC | AWS CloudFormation |
| Cloud | AWS |
| Compute | Amazon ECS on AWS Fargate |
| CI | GitHub Actions |
| Build target | aws |

## Scope Boundaries

### In Scope
- Templates for the image registry, the system, and one partner.
- Checks of the templates, and a run of their containers against local stand-ins.
- A guide with every command from deploy to delete.

### Out of Scope
- A deploy to AWS. The human owns the account.
- More than one container of `core-api` or the portal.

### Deferred
- Alarms, dashboards, and a redrive step. Blocked until row 27 (0000067-operations).

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Template errors | Zero `cfn-lint` errors and warnings | `npm run lint:templates` in CI |
| Open ports | Only port 443 and its redirect from 80 reach the internet | A unit test over every security group |
| Secrets | Zero secret values in a template or a plain container setting | A unit test |
| Waiting retries | A Svix restart loses none | The system spec restarts Svix |

## Constraints and Assumptions

### Constraints
- No database besides the one that Svix needs. Valkey serves the Svix queue only.
- No AWS call from CI or from this session.

### Assumptions
- The human has a public domain in Amazon Route 53. Impact if wrong: the certificate step needs other records.

## Scenario Paths

**Happy path:** an operator creates three stacks, registers a partner, and sees an event on the partner site.

**First-run path:** the operator makes the secret and the registry first, because the services need both.

**Error / sad path:** a new image fails its health check. Amazon ECS goes back to the last version.

**Cross-session continuity:** a task moves to another host. The outbox, the Svix data, and the waiting retries are still there.

## Acceptance Criteria

- [ ] AC-1: The templates pass `cfn-lint` and hold no secret and no open port beyond the balancer.
- [ ] AC-2: The containers that the templates describe carry an event from `core-api` to the partner site on local stand-ins.
- [ ] AC-3: The guide leads from an empty account to a delivered webhook, and back to an empty account.

## Environment

- Docker, and `cfn-lint` 1.64.0 from PyPI. No AWS account.

## Backlog pickup

- Every entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points: 4 for the templates, 1 for the start, 2 for the proof, and 1 for the guide.
