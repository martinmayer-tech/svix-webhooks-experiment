---
title: "Requirement: REQ-504 - Event read API"
summary: "The receiver serves stored events newest first to a caller with the read token, with a type filter and cursor paging."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-504 - Event read API

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I read stored events with a read token, so that only my BFF reads them.

## Functional Requirements

- `GET /v1/events` and `GET /v1/events/{id}` need `Authorization: Bearer {RECEIVER_READ_TOKEN}`.
- The receiver compares SHA-256 digests of the read token with `timingSafeEqual`. A missing or wrong token gets 401 with code `UNAUTHORIZED`.
- `GET /v1/events` returns `{ "data": [...], "nextCursor": ..., "stats": { "total", "byEventType" } }`, newest first by receipt.
- `limit` takes 1 to 100 and defaults to 20. `eventType` takes one of the 11 `api-events` types.
- `cursor` is an opaque string from a previous `nextCursor`. `nextCursor` is `null` on the last page.
- A bad `limit`, `eventType`, or `cursor` gets 400 with code `VALIDATION_ERROR`, and `details` names the field.
- `stats` counts the whole store, whatever the filter. ADR-0021 records why.
- `GET /v1/events/{id}` returns one stored event by its `svix-id`, or 404 with code `NOT_FOUND`.

## Acceptance Criteria

- [ ] AC-1: The read token guards both routes
  - Given a receiver with one stored event
  - When a client calls each read route with no token, and with the token's last character changed
  - Then each reply is 401 with code `UNAUTHORIZED`, and no reply holds the event
- [ ] AC-2: Order, filter, and paging
  - Given 25 stored events, 10 of them `order.created`
  - When the BFF lists with `limit` 10, follows `nextCursor` to the end, then lists with `eventType` `order.created`
  - Then the pages hold 10, 10, and 5 events newest first, the last `nextCursor` is `null`, and the filter returns only the 10 `order.created` events
- [ ] AC-3: Empty store and one event
  - Given a receiver with an empty store
  - When the BFF lists events and reads id `msg_none`
  - Then the list is 200 with `{ "data": [], "nextCursor": null, "stats": { "total": 0, "byEventType": {} } }`, and the read is 404 with code `NOT_FOUND`

## Dependencies

- REQ-503 for the store.
