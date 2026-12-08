---
title: "Feature Brief - Categories, customers, and orders"
summary: "core-api grows from products to the full catalogue and order API that partners use."
status: "approved"
version: "0.2.0"
---
# Feature Brief - Categories, customers, and orders

**Feature ID:** 0000019-core-api-catalogue-and-orders

> The agent drafted this brief from roadmap row 2 and `plan/north-star.md`.

## Business Goal

Partners need a complex CRUD API, not one resource. This slice adds categories, customers, and orders to `core-api`. It also fixes the 11 writes that roadmap row 3 turns into event types.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Categories CRUD | As a partner developer, I create, read, update, list, and delete categories, so that I can group products | must-have | 1 |
| Product category link | As a partner developer, I set a product's `categoryId` and filter products by category, so that I can browse a group | must-have | 1 |
| Customers CRUD | As a partner developer, I create, read, update, list, and delete customers, so that orders have an owner | must-have | 1 |
| Orders | As a partner developer, I place an order for a customer, read and list orders, and change an order's status, so that I can track it | must-have | 1 |
| Referential checks | As the API owner, I reject a reference to a missing resource and a delete that would orphan data, so that the data stays consistent | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | Every acceptance criterion passes in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `core-api` | microservice | existing | Serves the partner CRUD API from its OpenAPI contract |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| In-memory products store | `core-api` | none |
| In-memory categories store | `core-api` | none |
| In-memory customers store | `core-api` | none |
| In-memory orders store | `core-api` | none |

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
| Database | none, in-memory stores |
| ORM | none |
| Testing | Vitest for unit tests, Playwright Test 1.63.0 for system API tests |
| IaC | none |
| Cloud | AWS, from roadmap row 3 |
| Compute | local Node process |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- Categories CRUD under `/api/v1/categories`.
- An optional `categoryId` on products, and a `categoryId` filter on the product list.
- Customers CRUD under `/api/v1/customers`.
- Orders under `/api/v1/orders`: create, read, list with a `customerId` filter, and a status change.
- Referential checks: 422 `REFERENCE_NOT_FOUND` and 409 `CONFLICT`.

### Out of Scope
- Events, Svix, the partner services, and tracing. Rows 3 to 7 add them.
- Payments, stock levels, discounts, and tax.
- Order delete. A cancelled status takes its place.
- Any database.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Latency | p95 under 100 ms for a 3-item `POST /api/v1/orders` | 200 sequential requests in a system test |
| Availability | not constrained, local proof | none |
| Throughput | not constrained, local proof | none |
| Security | Every new route needs a valid API key | System API test |

## Constraints and Assumptions

### Constraints
- No database. Data lives in memory.
- The contract is the source of truth.
- Each write maps to exactly one of the 11 event types that row 3 publishes.

### Assumptions
- One store module per resource keeps `store.ts` readable. All stores stay inside `core-api`.

## Scenario Paths

**Happy path:**

> A partner creates a category, a product in it, and a customer. It places an order and moves it from `pending` to `delivered`.

**First-run path:**

> The service starts with empty stores. Each list returns an empty `data` array with `total` 0.

**Error / sad path:**

> An order that names a missing product returns 422 `REFERENCE_NOT_FOUND`. The service stores nothing.

**Cross-session continuity:**

> A restart clears every store by design, per ADR-0004. No state needs recovery.

## Acceptance Criteria

- [ ] AC-1: Categories support create, read, update, list, and delete with the statuses that products use. A duplicate `slug` returns 409 `CONFLICT`.
- [ ] AC-2: A product accepts an optional `categoryId`. `GET /api/v1/products?categoryId={id}` returns only that category's products. An unknown `categoryId` in a body returns 422 `REFERENCE_NOT_FOUND`.
- [ ] AC-3: Deleting a category that a product references returns 409 `CONFLICT`, and the category stays.
- [ ] AC-4: Customers support create, read, update, list, and delete. A duplicate `email` returns 409 `CONFLICT`. Deleting a customer with orders returns 409 `CONFLICT`.
- [ ] AC-5: `POST /api/v1/orders` returns 201 with status `pending`. Each line holds the product's name and unit price at order time. The total equals the sum of the line totals.
- [ ] AC-6: An order that names a missing customer or product returns 422 `REFERENCE_NOT_FOUND`. Lines in more than one currency return 422 `CURRENCY_MISMATCH`.
- [ ] AC-7: `PATCH /api/v1/orders/{id}/status` follows the status machine. A move it doesn't allow returns 409 `INVALID_STATUS_TRANSITION`.
- [ ] AC-8: `GET /api/v1/orders` pages like products and filters by `customerId`.
- [ ] AC-9: The contract test covers every new operation, and a call without a key to each new route returns 401.
- [ ] AC-10: A system test measures p95 under 100 ms for a 3-item order create over 200 requests.
