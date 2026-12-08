---
title: "Requirement: REQ-003 - Validation errors"
summary: "Reject a bad request with one error envelope."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-003 - Validation errors

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I get one error shape for every failure, so that my client can handle errors in one place.

## Functional Requirements

- Every error body is `{ "error": { "code", "message", "details"? } }`.
- A body, path, or query that breaks the contract returns 400 with code `VALIDATION_ERROR`. Each `details` item names the `field` and a `message`.
- An unexpected fault returns 500 with code `INTERNAL_ERROR` and a message with no internal detail.

## Acceptance Criteria

- [ ] AC-1: Missing field
  - Given a valid API key
  - When the client posts a product with no `name`
  - Then the response is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `name`
- [ ] AC-2: Bad id
  - Given a valid API key
  - When the client gets `/api/v1/products/not-a-uuid`
  - Then the response is 400 with code `VALIDATION_ERROR`
- [ ] AC-3: Internal fault
  - Given a handler that throws an unexpected error
  - When the client calls it
  - Then the response is 500 with code `INTERNAL_ERROR` and no stack trace

## Dependencies

- None.
