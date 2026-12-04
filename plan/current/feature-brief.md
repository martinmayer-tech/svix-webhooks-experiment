---
title: "Feature Brief - Platform skeleton and local stack"
summary: "An npm TypeScript workspace, a product manifest, a local Docker Compose stack, a telemetry bootstrap package, and a CI job."
status: "approved"
version: "0.1.0"
---
# Feature Brief - Platform skeleton and local stack

**Feature ID:** 0000002-platform-skeleton

> Built at P0 of initiative 0000001, step 1, from backlog entry 0000003. The chart accepts the brief, so no human edit preceded it.

## Business Goal

The repo has no application code, no product manifest, and no local stack. Steps 2 to 8 of initiative 0000001 need a TypeScript workspace, a running stack, and a CI job first. This step gives every later step one shared base to build and test on.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Workspace | As a developer, I run lint, type check, and unit tests from the repo root, so that every component shares one toolchain | must-have | 1 |
| Product manifest | As a developer, I read the product id from `product.yml`, so that versions and archives name the product | must-have | 1 |
| Local stack | As a developer, I start PostgreSQL, Kafka, Svix with Redis, and Jaeger with one command, so that later steps test against real services | must-have | 1 |
| Telemetry bootstrap | As a component author, I import one package for JSON logging and tracing, so that every service logs and traces the same way | must-have | 1 |
| CI job | As a reviewer, I see lint, type check, unit test, and stack health results on each pull request, so that a broken base never merges | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | `docker compose up --wait` reports every service healthy and `npm test` exits 0, locally and in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| platform-telemetry | component-pack | new | Shared pino logger and OpenTelemetry tracing bootstrap |
| local-stack | component-pack | new | Docker Compose stack for local development and CI, and its `.env` setup |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| PostgreSQL database `svix` | Svix server (third-party service run by local-stack) | none |
| Redis queue and cache | Svix server (third-party service run by local-stack) | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| platform-telemetry | Jaeger | OTLP over HTTP | Spans to `http://localhost:4318/v1/traces` by default |
| Svix server | PostgreSQL, Redis | TCP | Svix owns its schema and queue |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | none in this step |
| Frontend | none |
| Database | PostgreSQL 16 |
| ORM | none |
| Testing | Vitest |
| IaC | Docker Compose |
| Cloud | none |
| Compute | local Docker |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- npm workspace over `src/*` with ESLint, TypeScript type check, and Vitest.
- `product.yml` with id `svix-webhooks-experiment`.
- Compose stack: PostgreSQL 16, Kafka (`apache/kafka`, single-node KRaft), Svix server with Redis 7, Jaeger all-in-one, each with a health check.
- `.env.example` and a script that writes a git-ignored `.env` with a random Svix JWT secret.
- `platform-telemetry` package with a pino logger factory and an OpenTelemetry tracing bootstrap.
- GitHub Actions workflow with lint, type check, unit tests, and a stack health job.

### Out of Scope
- Any application service, REST API, schema, or Kafka topic. Later steps add them.
- Trace and span ids in log lines. Step 7 adds them.
- Production deployment.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Stack start | Every service healthy within 120 seconds once images are present | `docker compose up --wait --wait-timeout 120` exit code |
| Security | No committed secret | `.env` is git-ignored and `.env.example` holds no value |

## Constraints and Assumptions

### Constraints
- Only the step 1 rows of the chart `## Dependencies` table may enter the workspace.
- No schema change.

### Assumptions
- GitHub-hosted `ubuntu-latest` runners ship Docker with Compose.

## Scenario Paths

**Happy path:** A developer clones the repo, runs `npm ci`, `npm run stack:up`, and `npm test`. The stack reports healthy and the tests pass.

**First-run path:** No `.env` exists. `npm run stack:env` copies `.env.example` and fills a random Svix JWT secret. Svix runs its own migrations on first start.

**Error / sad path:** A service fails its health check. `docker compose up --wait` exits non-zero after 120 seconds and names the service.

**Cross-session continuity:** The stack keeps its data in named volumes. A rerun of `stack:env` keeps an existing `.env`, so the Svix secret stays stable.

## Acceptance Criteria

- [ ] `docker compose up --wait` reports every service healthy within 120 seconds once images are present, locally and in CI.
- [ ] `npm test` exits 0 locally and in CI.
- [ ] `npm run lint` and `npm run typecheck` exit 0 locally and in CI.
- [ ] `product.yml` holds id `svix-webhooks-experiment`.
- [ ] `platform-telemetry` exports a logger factory and a tracing bootstrap with unit tests.
