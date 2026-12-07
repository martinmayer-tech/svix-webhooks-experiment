---
title: "Feature Brief - Walking skeleton with products CRUD"
summary: "The first slice of core-api: products CRUD from an OpenAPI contract, with tests and CI."
status: "approved"
version: "0.1.0"
---
# Feature Brief - Walking skeleton with products CRUD

**Feature ID:** 0000018-walking-skeleton

> The agent drafted this brief from roadmap row 1 and `plan/north-star.md`.

## Business Goal

Partner developers need a contract-first CRUD API before any webhook can carry its events. This slice proves the whole build path with one resource. It ships products CRUD, system API tests, Playwright tests, and a CI job.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Products CRUD | As a partner developer, I create, read, update, list, and delete products through `core-api`, so that my system can manage the catalogue | must-have | 1 |
| Contract | As a partner developer, I read the OpenAPI contract that `core-api` serves, so that I can build a client from it | must-have | 1 |
| API key auth | As the API owner, I reject calls without a valid API key, so that only known partners reach the data | must-have | 1 |
| CI | As the maintainer, I see lint, type check, unit, and system API tests run on every PR, so that a broken change can't merge | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | Every acceptance criterion passes in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | new | Serves the partner CRUD API from its OpenAPI contract |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| In-memory products store | `core-api` | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Partner client | `core-api` | REST | `src/core-api/openapi.yaml` |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 6 |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Frontend | none |
| Database | none, in-memory store |
| ORM | none |
| Testing | Vitest for unit tests, Playwright Test 1.63.0 for system API tests |
| IaC | none |
| Cloud | AWS, from roadmap row 3 |
| Compute | local Node process |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- An npm workspace with lint, type check, Vitest, and Playwright Test.
- `core-api` with products CRUD under `/api/v1`, a public `/health`, and the served contract.
- A CI job for lint, type check, unit tests, and system API tests.
- `docs/mac-run-guide.md`, the list of checks left for the Mac.

### Out of Scope
- Categories, customers, and orders. Roadmap row 2 adds them.
- Events, Svix, the partner services, and tracing. Rows 3 to 7 add them.
- Any database.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Latency | p95 under 100 ms for `GET /api/v1/products/{id}` | 200 sequential requests in a system test |
| Availability | not constrained, local proof | none |
| Throughput | not constrained, local proof | none |
| Security | Every route except `/health` and the contract needs a valid API key | System API test |

## Constraints and Assumptions

### Constraints
- No database. Data lives in memory.
- The contract is the source of truth.

### Assumptions
- Fastify's validator accepts the 3.1 contract schemas once the loader removes OpenAPI-only keywords.

## Scenario Paths

**Happy path:**

> A partner client with a valid key creates, reads, updates, lists, and deletes a product. Each call returns the status the contract defines.

**First-run path:**

> The service starts with an empty store. The list returns an empty `data` array with `total` 0.

**Error / sad path:**

> An invalid body gets 400 `VALIDATION_ERROR` with field details. An unknown id gets 404 `NOT_FOUND`. A missing key gets 401 `UNAUTHORIZED`.

**Cross-session continuity:**

> A restart clears the store by design. No state needs recovery.

## Acceptance Criteria

- [ ] AC-1: `POST /api/v1/products` returns 201 with an id. `GET`, `PATCH`, and `DELETE` on `/api/v1/products/{id}` return 200, 200, and 204. A `GET` after the delete returns 404.
- [ ] AC-2: `GET /api/v1/products` returns `data` and `pagination` with `total`, `next`, and `previous`, and honours `limit` and `offset`.
- [ ] AC-3: An invalid body returns 400 with the error envelope, code `VALIDATION_ERROR`, and field details.
- [ ] AC-4: A call without a valid `x-api-key` returns 401 `UNAUTHORIZED`. `GET /health` and `GET /openapi.yaml` need no key.
- [ ] AC-5: A contract test shows that every operation in `openapi.yaml` has a route, and every route has an operation.
- [ ] AC-6: A CI job runs lint, type check, unit tests, and Playwright system API tests on every PR.
- [ ] AC-7: `docs/mac-run-guide.md` lists the checks that the cloud session can't run.
