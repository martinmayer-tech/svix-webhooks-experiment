---
title: "Requirement: REQ-1101 - core-api request edges"
summary: "core-api finds a record by its uppercase id, caps two numbers, reads an empty JSON body as none, and answers 400 for an unreadable body."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-1101 - core-api request edges

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I get the status the contract names for odd input, so that my client can rely on the contract.

## Functional Requirements

- This requirement fixes backlog entries 0000031, 0000032, and 0000033, and probe findings B6 and B7.
- 0000031: a route hook lowercases each id before a store reads it. It covers the path `id`, the body fields `categoryId`, `customerId`, and `lines[].productId`, and the query filters `categoryId` and `customerId`. ADR-0030 records why.
- 0000031: a reply and an event carry the stored lowercase id. The contract keeps `format: uuid` with no case `pattern`.
- 0000032: `Money.amount` gains `maximum: 9007199254740991` in `src/core-api/openapi.yaml`. Migration proposal M-004 records the change.
- B7: the `Offset` query parameter gains the same `maximum`. The pagination `offset` in a reply stays as it is.
- 0000033: a JSON content-type parser reads an empty body as no body. A route with a required body still answers 400 `VALIDATION_ERROR` for it.
- B6: the error handler maps a framework 413 or 415 to 400 `VALIDATION_ERROR` with the message "The request cannot be read.". REQ-003 sets that status. ADR-0030 records why the contract gains no 413 or 415.
- P3 rework: a router error goes through the same map by the `frameworkErrors` option. Two cases get 400 `VALIDATION_ERROR` "The request cannot be read.". One is a path with a broken percent code, such as `/api/v1/categories/%E0%A4%A`. The other is a path part over 100 characters. Neither gets the raw Fastify body or 414.
- The unit test lives at `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts`.
- The system test lives at `src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts`. It sends a `DELETE` with the header set to the running server, as backlog entry 0000033 asks.

## Acceptance Criteria

- [ ] AC-1: An uppercase id finds the record
  - Given a stored customer, a stored product, and an order for them
  - When the client sends `GET /api/v1/orders/{ID}` with the order id in uppercase
  - And the client sends `POST /api/v1/orders` with the customer id and the product id in uppercase
  - Then the get returns 200 with the lowercase order id
  - And the create returns 201, not 422 `REFERENCE_NOT_FOUND`
- [ ] AC-2: Numbers above the safe limit
  - Given a valid API key
  - When the client sends `POST /api/v1/products` with `price.amount` 9007199254740992
  - And the client sends `GET /api/v1/products?offset=1e21`
  - Then each reply is 400 with code `VALIDATION_ERROR`, with a detail whose `field` is `price.amount` or `offset`
  - But a product with `price.amount` 9007199254740991 returns 201
- [ ] AC-3: Empty and unreadable bodies
  - Given a stored category, product, and customer
  - When the client sends `DELETE` on each with `content-type: application/json` and no body
  - Then each reply is 204
  - And `POST /api/v1/products` with no content type, or with a 2 MB JSON body, returns 400 `VALIDATION_ERROR`, not 415 or 413

## Dependencies

- REQ-003 for the 400 `VALIDATION_ERROR` envelope. REQ-002 for `limit` and `offset`.
- ADR-0003 for contract-first routes. ADR-0030 for the boundary choices.
- Migration proposal M-004 at `src/core-api/docs/migrations/proposed-money-amount-maximum.md`.

## Input Validation

- [ ] Input source: the path `id`, the id body fields, and the id query filters of each `core-api` route
- [ ] Allowed character pattern: the contract's `format: uuid` in either case. The hook lowercases the value after the schema check passes
- [ ] maximum length: 36 characters, as `format: uuid` sets
- [ ] Failure behaviour: a value that breaks `format: uuid` gets 400 `VALIDATION_ERROR`, as before
- [ ] Logging policy: raw value not logged
