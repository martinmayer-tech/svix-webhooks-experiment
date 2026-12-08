---
title: "Requirement: REQ-005 - Contract parity"
summary: "Serve the contract and keep the routes in step with it."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-005 - Contract parity

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-002
**Priority:** must-have

## User Story

As a partner developer, I read the OpenAPI contract that `core-api` serves, so that I can build a client from it.

## Functional Requirements

- `src/core-api/openapi.yaml` is the source of truth. The service loads its request schemas from it at start-up.
- `GET /openapi.yaml` returns the file with content type `application/yaml`.
- A test fails when an operation in the contract has no route, or a route has no operation.

## Acceptance Criteria

- [ ] AC-1: Served contract
  - Given the service runs
  - When the client gets `/openapi.yaml` with no key
  - Then the response is 200 and parses as OpenAPI 3.1 with the products paths
- [ ] AC-2: Parity
  - Given the contract and the registered routes
  - When the contract test compares method and path pairs
  - Then both sets are equal
- [ ] AC-3: Responses match the contract
  - Given the system API tests run
  - When each response returns
  - Then its body validates against the contract schema for its status code

## Dependencies

- REQ-001 to REQ-004.
