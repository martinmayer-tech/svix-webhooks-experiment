---
title: "Requirement: REQ-1201 - core-api page numbers"
summary: "core-api accepts limit and offset as decimal digits only, so no list reply holds null in its pagination."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-1201 - core-api page numbers

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I get 400 for a `limit` or `offset` that is not a whole number, so that no reply holds `null`.

## Functional Requirements

- This requirement fixes probe finding C1.
- Every `core-api` list route checks the raw query text of `limit` and `offset` before the schema check runs. The list routes are `GET /api/v1/products`, `/categories`, `/customers`, and `/orders`.
- The check accepts text of decimal digits only, `^[0-9]+$`, whose value is a safe whole number. Leading zeros stay valid, so `005` reads as 5.
- Any other text gets 400 `VALIDATION_ERROR` with the message "The request breaks the contract.". The reply holds one detail whose `field` is `limit` or `offset`.
- The refused forms include `Infinity`, `-Infinity`, `NaN`, `1e400`, `1e1`, `0x10`, `0b11`, `1.5`, a sign, a space, and 400 digits.
- The contract bounds stay: `limit` from 1 to 100 and `offset` from 0 to 9007199254740991. A value outside them still gets 400 from the schema check.
- The check runs for GET and for HEAD on the list routes. A refused HEAD gets status 400 with no body, and builds no list (security finding S-003).
- A repeated key, such as `limit=1&limit=2`, keeps its present reply. The check reads each value of the key.
- The contract text in `src/core-api/openapi.yaml` stays as it is.
- The unit test lives at `src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts`.

## Acceptance Criteria

- [ ] AC-1: Non-decimal page numbers get 400
  - Given a `core-api` app with an API key and 3 stored categories
  - When the client sends `GET /api/v1/categories` with `limit` as each of `Infinity`, `1e400`, `0x10`, `1e1`, and 400 ones
  - Then each reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `limit`
- [ ] AC-2: A non-decimal offset gets 400
  - Given the same app
  - When the client sends `GET /api/v1/products` with `offset` as each of `Infinity`, `-Infinity`, and `0b11`
  - Then each reply is 400 with code `VALIDATION_ERROR` and a detail whose `field` is `offset`
- [ ] AC-3: Plain digits still page
  - Given the same app with 3 stored categories
  - When the client sends `GET /api/v1/categories?limit=002&offset=1`
  - Then the reply is 200 with `pagination` `{ "total": 3, "limit": 2, "offset": 1, "previous": 0 }`
  - And no number in `pagination` is `null`

## Dependencies

- REQ-002 for list pagination and its bounds.
- REQ-1101 and ADR-0030 for the safe limit on `offset`.

## Input Validation

- [ ] Input source: the `limit` and `offset` query values of the `core-api` list routes
- [ ] Allowed character pattern: `^[0-9]+$`, with a value that is a safe whole number
- [ ] maximum length: no fixed length. The value must be a safe whole number, so 400 ones fail
- [ ] Failure behaviour: 400 `VALIDATION_ERROR` with one detail that names the field
- [ ] Logging policy: raw value not logged
