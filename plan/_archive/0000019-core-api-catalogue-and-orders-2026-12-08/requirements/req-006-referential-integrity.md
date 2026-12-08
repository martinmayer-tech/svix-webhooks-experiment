---
title: "Requirement: REQ-006 - Referential integrity"
summary: "Refuse missing references and deletes that orphan data."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-006 - Referential integrity

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-005
**Priority:** must-have

## User Story

As the API owner, I reject a missing reference and a delete that orphans data, so that the data stays consistent.

## Functional Requirements

- A missing `categoryId`, `customerId`, or `productId` in a body returns 422 `REFERENCE_NOT_FOUND`, with a detail that names the field.
- Lines in more than one currency return 422 `CURRENCY_MISMATCH`.
- An order total above `Number.MAX_SAFE_INTEGER` returns 422 `VALIDATION_ERROR`.
- Deleting a category with products, or a customer with orders, returns 409 `CONFLICT`.
- A refused request changes no store.

## Acceptance Criteria

- [ ] AC-1: Missing product in an order
  - Given a customer and no product with id X
  - When the client places an order with a line for X
  - Then the response is 422 `REFERENCE_NOT_FOUND`, and the order list stays empty
- [ ] AC-2: Mixed currencies
  - Given a GBP product and a EUR product
  - When the client orders both in one order
  - Then the response is 422 with code `CURRENCY_MISMATCH`
- [ ] AC-3: Orphaning delete
  - Given a category with a product, and a customer with an order
  - When the client deletes the category and then the customer
  - Then both return 409 `CONFLICT`, and both records stay

## Dependencies

- REQ-001 to REQ-004. ADR-0008.
