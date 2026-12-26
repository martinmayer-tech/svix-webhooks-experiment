---
title: "Requirement: REQ-1501 - Strict UUID ids"
summary: "core-api answers 400 for an id that is not a plain 36-character UUID, and api-events refuses an event that holds one."
status: "active"
version: "0.14.0"
---
# Requirement: REQ-1501 - Strict UUID ids

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Source:** US-001
**Priority:** must-have

## User Story

As an API client, I get 400 for an id that is not a plain UUID, so that a bad filter never looks empty.

## Functional Requirements

- This requirement fixes probe finding A1 in `core-api` and `api-events`.
- `ajv-formats` 3.0.1 lets the `uuid` format hold a `urn:uuid:` prefix. The stores compare plain ids, so such a filter matches nothing.
- Both `src/validator.ts` files register their own `uuid` format after `addFormats` (ADR-0043).
- The format is `/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i`. It accepts either case, as ADR-0030 sets.
- In `core-api`, the format goes into `createAjv`, so it covers the path, the query, and the body.
- No contract or event schema changes. Each already names `format: uuid`.
- The dispatcher and the receiver call `validateEvent`, so they gain the rule with no change of their own.
- The `core-api` test lives at `src/core-api/tests/unit/test-req-1501-strict-uuid-ids.test.ts`.
- The `api-events` test lives at `src/api-events/tests/unit/test-req-1501-strict-uuid-ids.test.ts`.

## Acceptance Criteria

- [ ] AC-1: `core-api` refuses a prefixed id
  - Given a `core-api` app that holds one product in one category
  - When a client sends that category id with a `urn:uuid:` prefix as the `categoryId` filter
  - And sends prefixed ids in a path, a product body, and an order line
  - Then each reply is 400 `VALIDATION_ERROR` that names the field
- [ ] AC-2: A plain id keeps its reply
  - Given the same app
  - When a client sends the plain id in lower case and then in upper case
  - Then the list holds the product both times
- [ ] AC-3: `api-events` refuses a prefixed id
  - Given a valid `product.created` event
  - When a test adds the prefix to `id`, and then to `data.id`
  - Then `validateEvent` returns `valid: false` with an error that names the path
  - And the unchanged event stays valid

## Dependencies

- REQ-1101 for the 400 on an unreadable request, and ADR-0030 for the id case rule.
- ADR-0043 for the strict format.
