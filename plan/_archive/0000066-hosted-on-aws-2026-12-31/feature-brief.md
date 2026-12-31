---
title: "Feature Brief - Production images"
summary: "Every service builds to plain Node and runs from a small container image behind a load balancer."
status: "approved"
version: "0.24.0"
---
# Feature Brief - Production images

**Feature ID:** 0000066-hosted-on-aws

> The agent drafted this brief from roadmap row 25 and `plan/north-star.md`.

## Business Goal

The north star asks for one real partner on a hosted AWS service. Today each service starts from its TypeScript source with a development tool, and no container exists. Behind a load balancer, all callers would share one rate limit.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Production build | As an operator, I build each service to one file, so that it runs with plain Node and no development tool | must-have | 1 |
| Images | As an operator, I get one small image for each service, so that a container host can run it | must-have | 1 |
| Trusted proxy | As a partner, I have my own rate limit behind a load balancer, so that another caller can't lock me out | must-have | 1 |
| Proof from images | As an operator, I see an event cross the whole system in containers, so that I trust the images | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| service-images | tool | new | Build each service to one file and one image |
| core-api | service | existing | Read the caller address from a trusted proxy |
| partner-portal | service | existing | Read the caller address from a trusted proxy |
| partner-receiver | service | existing | Read the caller address from a trusted proxy |
| partner-bff | service | existing | Read the caller address from a trusted proxy |
| end-to-end | test-suite | existing | Prove the images |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Event outbox file, on a mounted folder | core-api | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| load balancer | four services | `X-Forwarded-For` | The balancer adds the caller address at the right end |
| container host | each image | Health check command | `/nodejs/bin/node dist/health-check.mjs` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | dockerfile |
| Cloud | none for this feature |
| Compute | docker |
| CI | GitHub Actions |
| Build target | docker |

## Scope Boundaries

### In Scope
- One command that builds six bundles, and one that builds six images.
- A health check command in each image.
- The `TRUSTED_PROXY_ADDRESSES` setting in the four services that count callers.
- A whole-system proof from the images.

### Out of Scope
- An image for Svix, PostgreSQL, or the collector. Each has a public one.
- A push to a registry.

### Deferred
- The AWS templates. Blocked until row 26 (0000070-aws-infrastructure).

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Image size | Each image under 250 MB | `docker image inspect` in the system spec |
| Stop time | Each container stops within 10 s of `SIGTERM`, with exit 0 | The system spec |
| Isolation | A caller over its limit blocks zero other callers behind the same proxy | A unit test in each service and a system test |

## Constraints and Assumptions

### Constraints
- No database, and no AWS account.
- Each service still refuses clear text beyond loopback (ADR-0047).

### Assumptions
- The load balancer adds the caller address at the right end of `X-Forwarded-For`, as an Application Load Balancer does by default. Impact if wrong: callers share a count again.

## Scenario Paths

**Happy path:** an operator builds the images, starts them with settings and certificates, and an API change reaches the partner site.

**First-run path:** a container starts with no settings. It names the missing setting and exits with 1.

**Error / sad path:** a caller sends its own `X-Forwarded-For` to escape its limit. The service ignores that entry.

**Cross-session continuity:** a `core-api` container stops with events in the outbox. The next one on the same mounted folder sends them.

## Acceptance Criteria

- [ ] AC-1: Each service runs from one built file with plain Node.
- [ ] AC-2: Each image runs as a user without root, on a read-only file system.
- [ ] AC-3: Behind a trusted proxy, each caller has its own limit, and no header from a caller changes that.
- [ ] AC-4: On the whole system, an event reaches the partner BFF from containers only.

## Environment

- Docker 29.9.3 runs Svix server v1.105.0 and PostgreSQL 16 on the host network.

## Backlog pickup

- 0000042 S-011: pull in that finding. The entry stays for its other findings.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points: 1 for the build, 2 for the images, 4 for the trusted proxy, and 1 for the proof.
