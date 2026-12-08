# Execution Plan - Categories, customers, and orders

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Version:** 0.2.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-001-categories-crud.md](requirements/req-001-categories-crud.md) | Create, read, update, list, and delete categories |
| [req-002-product-category-link.md](requirements/req-002-product-category-link.md) | A product names an optional category, and the list filters by it |
| [req-003-customers-crud.md](requirements/req-003-customers-crud.md) | Create, read, update, list, and delete customers |
| [req-004-orders-create-and-read.md](requirements/req-004-orders-create-and-read.md) | Place an order with a price snapshot, then read and list orders |
| [req-005-order-status-machine.md](requirements/req-005-order-status-machine.md) | Move an order through its statuses by a fixed table |
| [req-006-referential-integrity.md](requirements/req-006-referential-integrity.md) | Refuse missing references and deletes that orphan data |
| [req-007-contract-and-auth-coverage.md](requirements/req-007-contract-and-auth-coverage.md) | Every new route is in the contract and needs an API key |
| [req-008-order-latency.md](requirements/req-008-order-latency.md) | Order create stays fast enough for an interactive client |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Create a 3-line order | p95 under 100 ms | 200 sequential `POST /api/v1/orders` calls in a system test |
| NFR-002 | Security | Auth on every `/api/v1/` route | 100% of 19 operations return 401 with no key | The existing system test loops over every contract operation |
| NFR-003 | Privacy | No customer email in the logs | 0 log lines hold a request body | A unit test reads the log output of a customer create |

## API Summary

The full contract is in `openapi-spec.yaml`. Product routes stay as they are, with an added `categoryId`.

| Method | Path | Description | Feature |
|--------|------|-------------|---------|
| GET | /api/v1/products | List products, with an optional `categoryId` filter | REQ-002 |
| POST, PATCH | /api/v1/products, /api/v1/products/{id} | Accept an optional `categoryId` | REQ-002 |
| GET | /api/v1/categories | List a page of categories | REQ-001 |
| POST | /api/v1/categories | Create a category | REQ-001 |
| GET | /api/v1/categories/{id} | Read a category | REQ-001 |
| PATCH | /api/v1/categories/{id} | Update a category | REQ-001 |
| DELETE | /api/v1/categories/{id} | Delete a category with no products | REQ-001, REQ-006 |
| GET | /api/v1/customers | List a page of customers | REQ-003 |
| POST | /api/v1/customers | Create a customer | REQ-003 |
| GET | /api/v1/customers/{id} | Read a customer | REQ-003 |
| PATCH | /api/v1/customers/{id} | Update a customer | REQ-003 |
| DELETE | /api/v1/customers/{id} | Delete a customer with no orders | REQ-003, REQ-006 |
| GET | /api/v1/orders | List orders, with an optional `customerId` filter | REQ-004 |
| POST | /api/v1/orders | Place an order | REQ-004, REQ-006 |
| GET | /api/v1/orders/{id} | Read an order | REQ-004 |
| PATCH | /api/v1/orders/{id}/status | Change an order's status | REQ-005 |

## Data Model Summary

The full shape lands in `src/core-api/docs/data-contract.md`.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Product | core-api | id, name, sku, price, categoryId | Many to one category, optional |
| Category | core-api | id, name, slug | One to many products |
| Customer | core-api | id, name, email, phone | One to many orders |
| Order | core-api | id, customerId, status, lines, total | Many to one customer. Lines copy product data |

## Component Interactions

```mermaid
flowchart LR
    P[Partner client] -->|REST with x-api-key| C[core-api]
    C --> PS[(Products)]
    C --> CS[(Categories)]
    C --> US[(Customers)]
    C --> OS[(Orders)]
    OS -.->|snapshot at create| PS
```

## Test impact

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `tests/unit/test-req-003-validation-errors.test.ts:5` and `:71` type a fake `ProductStore`. Any new method on that interface breaks it | U1-core-api |
| Public interface change | `tests/unit/test-req-001-products-crud.test.ts:6` and `:93` call `createInMemoryStore()` | U1-core-api |
| Schema or data shape change | `tests/system/support.ts`, `req-001-products-crud.spec.ts`, and `nfr-001-latency.spec.ts` read the product shape. An optional `categoryId` keeps them valid | U1-core-api |
| Output change | `tests/system/nfr-002-auth-coverage.spec.ts:31` expects at least 5 operations. It loops over the contract, so it covers the new ones | U2-system-tests |
| New test file | none found. Vitest picks up `tests/unit/**/*.test.ts` through `src/core-api/vitest.config.ts` | U1-core-api |
| New test file | none found. Playwright picks up `tests/system/**/*.spec.ts` through `src/core-api/playwright.config.ts` | U2-system-tests |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/openapi.yaml | 12729a1 | U1-core-api |
| src/core-api/src/app.ts | 12729a1 | U1-core-api |
| src/core-api/src/store.ts | 12729a1 | U1-core-api |
| src/core-api/src/errors.ts | 12729a1 | U1-core-api |
| src/core-api/src/contract.ts | 12729a1 | U1-core-api |
| src/core-api/src/categories.ts | new | U1-core-api |
| src/core-api/src/customers.ts | new | U1-core-api |
| src/core-api/src/orders.ts | new | U1-core-api |
| src/core-api/tests/unit/ | 12729a1 | U1-core-api |
| src/core-api/tests/system/support.ts | 12729a1 | U2-system-tests |
| src/core-api/tests/system/nfr-002-auth-coverage.spec.ts | 12729a1 | U2-system-tests |
| src/core-api/component.yml | 12729a1 | U3-living-docs |
| src/core-api/docs/ | 12729a1 | U3-living-docs |
| docs/api-index.md | 12729a1 | U3-living-docs |
| docs/architecture-overview.md | 12729a1 | U3-living-docs |
| docs/decisions-index.md | 12729a1 | U3-living-docs |
| docs/component-registry.md | 12729a1 | U3-living-docs |
| product.yml | 12729a1 | U3-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api | none | src/core-api/openapi.yaml, src/core-api/src/, src/core-api/tests/unit/ | 1 | Every other unit needs the new routes and stores | none |
| U2-system-tests | U1-core-api | src/core-api/tests/system/ | 2 | none | port:3000 |
| U3-living-docs | U1-core-api | src/core-api/component.yml, src/core-api/docs/, docs/api-index.md, docs/architecture-overview.md, docs/decisions-index.md, docs/component-registry.md, product.yml | 2 | none | none |
| U6-contract-tidy | U1-core-api | src/core-api/openapi.yaml, plan/current/openapi-spec.yaml | 2 | none | none |
| U7-log-privacy | U2-system-tests | src/core-api/src/app.ts, src/core-api/tests/unit/test-nfr-003-log-privacy.test.ts | 3 | It edits app.ts, which the U2 system run serves | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | One store module per resource keeps the code readable | A shared generic store replaces them in P2 |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
