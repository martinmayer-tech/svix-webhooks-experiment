---
title: "Requirement: REQ-004 - API key auth"
summary: "Reject calls without a valid API key."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-004 - API key auth

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-003
**Priority:** must-have

## User Story

As the API owner, I reject calls without a valid API key, so that only known partners reach the data.

## Functional Requirements

- Every `/api/v1/` route needs an `x-api-key` header that matches one key in `CORE_API_KEYS`.
- The check compares keys in constant time.
- `GET /health` and `GET /openapi.yaml` need no key.
- The service exits with an error at start-up if `CORE_API_KEYS` is empty or unset.

## Acceptance Criteria

- [ ] AC-1: Missing or wrong key
  - Given the service runs with one configured key
  - When the client calls `GET /api/v1/products` with no key, and again with a wrong key
  - Then both responses are 401 with code `UNAUTHORIZED`
- [ ] AC-2: Public routes
  - Given the service runs
  - When the client calls `GET /health` with no key
  - Then the response is 200 with `status` set to `ok`
- [ ] AC-3: No configured key
  - Given `CORE_API_KEYS` is unset
  - When the service starts
  - Then start-up fails with a message that names `CORE_API_KEYS`

## Dependencies

- REQ-003 for the error envelope.
