---
title: "Requirement: REQ-007 - Contract and auth coverage"
summary: "Every new route is in the contract and needs an API key."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-007 - Contract and auth coverage

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-005
**Priority:** must-have

## User Story

As the API owner, I reject a missing reference and a delete that orphans data, so that the data stays consistent.

## Functional Requirements

- `src/core-api/openapi.yaml` holds every new operation, with its request and response schemas.
- The contract test finds a route for each operation and an operation for each route.
- Every new route returns 401 `UNAUTHORIZED` without a valid `x-api-key`.
- System tests check each 2xx body against the contract schema.

## Acceptance Criteria

- [ ] AC-1: Contract parity
  - Given the built app
  - When the contract test compares routes with operations
  - Then both sets match, with 19 operations under `/api/v1`
- [ ] AC-2: Auth sweep
  - Given no API key
  - When the system test calls every `/api/v1` operation
  - Then each returns 401 with code `UNAUTHORIZED`
- [ ] AC-3: Body shape
  - Given a valid key
  - When a system test gets a category, a customer, and an order
  - Then each body passes the contract schema

## Dependencies

- REQ-001 to REQ-005.
