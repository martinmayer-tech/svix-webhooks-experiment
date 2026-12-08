---
title: "Requirement: REQ-002 - List pagination"
summary: "List products with offset pagination."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-002 - List pagination

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I list products a page at a time, so that my system can read a large catalogue.

## Functional Requirements

- `GET /api/v1/products` takes `limit` (1 to 100, default 20) and `offset` (0 or more, default 0).
- The response holds `data`, sorted by `createdAt` then `id`, and `pagination` with `total`, `limit`, `offset`, `next`, and `previous`.
- `next` and `previous` hold the offset of the next or previous page. The response omits each one when no such page exists.

## Acceptance Criteria

- [ ] AC-1: Empty list
  - Given an empty store
  - When the client lists products
  - Then the response is 200 with `data` set to `[]` and `pagination.total` set to 0
- [ ] AC-2: Pages
  - Given 5 stored products
  - When the client lists with `limit=2&offset=2`
  - Then `data` holds the third and fourth products, `next` is 4, and `previous` is 0
- [ ] AC-3: Bad limit
  - Given any store
  - When the client lists with `limit=0`
  - Then the response is 400 with code `VALIDATION_ERROR`

## Dependencies

- REQ-001 for stored products.
