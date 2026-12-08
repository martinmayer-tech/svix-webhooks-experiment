---
title: "Requirement: REQ-002 - Product category link"
summary: "A product names an optional category, and the list filters by it."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-002 - Product category link

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-002
**Priority:** must-have

## User Story

As a partner developer, I set a product's `categoryId` and filter products by category, so that I can browse a group.

## Functional Requirements

- Product create and update accept an optional `categoryId`, a UUID. A product returns it when set.
- `PATCH` with `categoryId: null` removes the link.
- `GET /api/v1/products?categoryId={id}` returns only the products in that category, paged as before.
- A `categoryId` that names no category returns 422 `REFERENCE_NOT_FOUND`, with a detail for `categoryId`.

## Acceptance Criteria

- [ ] AC-1: Link and filter
  - Given category A with 2 products and category B with 1 product
  - When the client lists products with `categoryId` set to A
  - Then the page holds the 2 products of A and `total` 2
- [ ] AC-2: Missing category
  - Given no category with id X
  - When the client creates a product with `categoryId` X
  - Then the response is 422 with code `REFERENCE_NOT_FOUND`, and the product list stays the same
- [ ] AC-3: Unlink
  - Given a product in category A
  - When the client patches it with `categoryId: null`
  - Then the response is 200 and the product has no `categoryId`

## Dependencies

- REQ-001 for categories. REQ-006 for the reference error.
