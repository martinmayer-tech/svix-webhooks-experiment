---
title: "Requirement: REQ-003 - Customers CRUD"
summary: "Create, read, update, list, and delete customers."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-003 - Customers CRUD

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-003
**Priority:** must-have

## User Story

As a partner developer, I create, read, update, list, and delete customers, so that orders have an owner.

## Functional Requirements

- `POST /api/v1/customers` takes `name`, `email`, and an optional `phone`. It returns 201 with the customer, a UUID `id`, and `createdAt` and `updatedAt` times.
- `email` uses the `email` format. `phone` matches `^\+[1-9][0-9]{6,14}$`.
- `GET`, `PATCH`, and `DELETE` on `/api/v1/customers/{id}` return 200, 200, and 204. An unknown id returns 404 `NOT_FOUND`.
- `GET /api/v1/customers` pages with `limit` and `offset`.
- A second customer with the same `email`, ignoring case, returns 409 `CONFLICT`.

## Acceptance Criteria

- [ ] AC-1: Customer lifecycle
  - Given a valid API key
  - When the client creates, reads, patches, and deletes a customer with no orders
  - Then the calls return 201, 200, 200, and 204, and a later get returns 404
- [ ] AC-2: Duplicate email
  - Given a customer with email `ann@example.com`
  - When the client creates another with email `ANN@example.com`
  - Then the response is 409 with code `CONFLICT`
- [ ] AC-3: Bad email
  - Given a valid API key
  - When the client creates a customer with email `not-an-email`
  - Then the response is 400 `VALIDATION_ERROR` with a detail for `email`

## Dependencies

- REQ-006 for the conflict check. REQ-007 for auth and contract coverage.
