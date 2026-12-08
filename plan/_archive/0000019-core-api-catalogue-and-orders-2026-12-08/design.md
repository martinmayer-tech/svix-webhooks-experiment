# Design - 0000019-core-api-catalogue-and-orders

## Feature
- Problem: partners have one resource in `core-api`, not the complex CRUD API the north star asks for.
- Adoption mode: standard-iterative. Signal: `src/core-api/` holds source beside the 0000018 archive.
- Feature ID: 0000019-core-api-catalogue-and-orders
- Version: 0.2.0, a minor bump from 0.1.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner developer, I create, read, update, list, and delete categories, so that I can group products.
  - US-002: As a partner developer, I set a product's `categoryId` and filter products by category, so that I can browse a group.
  - US-003: As a partner developer, I create, read, update, list, and delete customers, so that orders have an owner.
  - US-004: As a partner developer, I place, read, and list orders and change their status, so that I can track each one.
  - US-005: As the API owner, I reject a missing reference and a delete that orphans data, so that the data stays consistent.
- Acceptance criteria confirmed: 10 (AC-1 to AC-10 in `feature-brief.md`)
- Constraints: no database. The contract is the source of truth. Each write maps to one of the 11 event types in row 3.
- Integrations: none.

## Architecture Layer
- Latency target: p95 under 100 ms for a 3-item `POST /api/v1/orders` over 200 sequential local requests.
- Availability target: not constrained. The system is a local proof.
- Scalability target: not constrained. The system is a local proof.
- Security: the API key from ADR-0005 covers every new route. Customers hold fake names and emails, class confidential. Logs never hold request bodies.
- Data privacy: the customer data is fake. No regulated data.
- Observability: structured JSON logs with a request id. Roadmap row 7 adds tracing.
- Cost boundary: not constrained.

## Engineering Layer
- Stack: no change from ADR-0002 and ADR-0006. No new runtime dependency.
- Components: `core-api` serves the partner CRUD API from `src/core-api/openapi.yaml`.
- Data ownership: `core-api` owns the products, categories, customers, and orders stores.
- Deployment: one local Node process on a configurable port.
- API versioning: URL prefix `/api/v1/`.
- Writes and their future event types:

| Write | Event type for row 3 |
|-------|----------------------|
| Create, update, and delete a product | `product.created`, `product.updated`, `product.deleted` |
| Create, update, and delete a category | `category.created`, `category.updated`, `category.deleted` |
| Create, update, and delete a customer | `customer.created`, `customer.updated`, `customer.deleted` |
| Create an order | `order.created` |
| Change an order's status | `order.status-changed` |

- Order status machine: `pending` to `paid` or `cancelled`. `paid` to `shipped` or `cancelled`. `shipped` to `delivered`. `delivered` and `cancelled` are final.
- Error codes added: 409 `CONFLICT`, 409 `INVALID_STATUS_TRANSITION`, 422 `REFERENCE_NOT_FOUND`, and 422 `CURRENCY_MISMATCH`.

## Component Paths
- src/core-api/
- docs/
- product.yml

## Scope
- In: categories CRUD, the product category link and filter, customers CRUD, orders with a status machine, and referential checks.
- Out: events, Svix, partner services, tracing, payments, stock, order delete, and any database.
- Deferred: nothing deferred.

## Assumptions
- One store module per resource keeps the code readable. Impact if wrong: a shared generic store replaces them in P2.
- An order total of up to 100 lines of 1000 units stays inside a safe integer. Impact if wrong: the contract caps line count and quantity, and a check rejects a larger total.

## Risks
- The contract and the routes drift apart. Likelihood low, impact high. The contract test fails on any drift.
- Cross-store checks race in one process. Likelihood low, impact low. Node runs each handler to the end without a yield.
- An order total overflows a safe integer. Likelihood low, impact medium. Caps on lines and quantity prevent it.

## Dependencies
- Upstream: the products slice from 0000018.
- Downstream: row 3 maps each write to an event type.
- Approved dependencies: no new ones.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-001 - categories-crud | ravintio-implement | Store, routes, and contract through the TDD loop |
| REQ-002 - product-category-link | ravintio-implement | A reference check and a list filter |
| REQ-003 - customers-crud | ravintio-implement | Store, routes, and contract through the TDD loop |
| REQ-004 - orders-create-and-read | ravintio-implement | Price snapshot and total logic need unit tests |
| REQ-005 - order-status-machine | ravintio-implement | A transition table with unit and system tests |
| REQ-006 - referential-integrity | ravintio-implement | Shared conflict and reference errors |
| REQ-007 - contract-and-auth-coverage | ravintio-implement | The contract test and auth sweep extend to new routes |
| REQ-008 - order-latency | ravintio-implement | A system test measures p95 |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 08 Dec 2026 @ 12:17 AM UTC
