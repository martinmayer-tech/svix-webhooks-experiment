---
title: "Requirement: REQ-005 - Order status machine"
summary: "Move an order through its statuses by a fixed table."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-005 - Order status machine

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-004
**Priority:** must-have

## User Story

As a partner developer, I place, read, and list orders and change their status, so that I can track each one.

## Functional Requirements

- `PATCH /api/v1/orders/{id}/status` takes `{ "status": ... }` and returns 200 with the order.
- Allowed moves: `pending` to `paid` or `cancelled`, `paid` to `shipped` or `cancelled`, and `shipped` to `delivered`.
- Any other move returns 409 `INVALID_STATUS_TRANSITION`. The message names the current and the asked status.
- Each allowed move sets a new `updatedAt`.

## Acceptance Criteria

- [ ] AC-1: Full path
  - Given a `pending` order
  - When the client moves it to `paid`, `shipped`, and `delivered`
  - Then each call returns 200 with the new status
- [ ] AC-2: Refused move
  - Given a `shipped` order
  - When the client moves it to `cancelled`
  - Then the response is 409 with code `INVALID_STATUS_TRANSITION`, and the order stays `shipped`
- [ ] AC-3: Final status
  - Given a `cancelled` order
  - When the client moves it to `paid`
  - Then the response is 409 with code `INVALID_STATUS_TRANSITION`

## Dependencies

- REQ-004 for orders. ADR-0007.
