---
title: "Requirement: REQ-001 - Products CRUD"
summary: "Create, read, update, and delete one product."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-001 - Products CRUD

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I create, read, update, list, and delete products through `core-api`, so that my system can manage the catalogue.

## Functional Requirements

- `POST /api/v1/products` takes `name`, `price` (`amount` in minor units and a 3-letter `currency`), an optional `description`, and an optional `sku`. It returns 201 with the product, a UUID `id`, and `createdAt` and `updatedAt` times.
- `GET /api/v1/products/{id}` returns 200 with the product.
- `PATCH /api/v1/products/{id}` changes the fields it gets, sets a new `updatedAt`, and returns 200.
- `DELETE /api/v1/products/{id}` returns 204 with no body.
- An unknown or deleted id returns 404 with code `NOT_FOUND`.

## Acceptance Criteria

- [ ] AC-1: Create and read back
  - Given an empty store and a valid API key
  - When the client posts a valid product and then gets it by the returned id
  - Then the post returns 201 and the get returns 200 with the same fields
- [ ] AC-2: Update
  - Given a stored product
  - When the client patches its `name`
  - Then the response is 200 with the new name and a later `updatedAt`
- [ ] AC-3: Delete
  - Given a stored product
  - When the client deletes it and then gets it
  - Then the delete returns 204 and the get returns 404 with code `NOT_FOUND`

## Dependencies

- REQ-003 for the error envelope. REQ-004 for auth.
