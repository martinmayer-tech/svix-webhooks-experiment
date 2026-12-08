---
title: "Scope - Categories, customers, and orders"
summary: "In, out, and deferred boundaries for the catalogue and orders slice."
status: "active"
version: "0.2.0"
---
# Scope - Categories, customers, and orders

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Version:** 0.2.0

## In Scope

- Categories CRUD under `/api/v1/categories`, with a unique `slug`.
- An optional `categoryId` on products, and a `categoryId` filter on the product list.
- Customers CRUD under `/api/v1/customers`, with a unique `email`.
- Orders under `/api/v1/orders`: create with a price snapshot, read, list with a `customerId` filter, and a status change.
- The order status machine from ADR-0007.
- Referential checks from ADR-0008: 422 `REFERENCE_NOT_FOUND`, 422 `CURRENCY_MISMATCH`, 409 `CONFLICT`, and 409 `INVALID_STATUS_TRANSITION`.
- Contract, unit, and Playwright system API tests for each new route.
- Updates to the `core-api` manifest, its docs, and the living docs.

## Out of Scope

- Events and EventBridge. Roadmap row 3.
- Svix, the partner services, and tracing. Rows 4 to 7.
- Payments, stock levels, discounts, and tax. The story map names payment and stock as a gap.
- Nested categories. The story map names it as a gap.
- Order delete and order line changes. Cancel takes their place, per ADR-0007.
- Any database.

## Deferred

- Nothing deferred.
