---
title: "Requirement: REQ-505 - BFF views"
summary: "The BFF reads the receiver with the read token and serves webhook views and a summary for a site."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-505 - BFF views

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I read events and a summary from the BFF, so that a site can show them.

## Functional Requirements

- Each BFF route makes one receiver call with `Authorization: Bearer {RECEIVER_READ_TOKEN}`.
- `GET /v1/webhooks` takes the same `limit`, `cursor`, and `eventType` query as the receiver list. It checks them itself and returns `{ "data": [...], "nextCursor": ... }`.
- `GET /v1/webhooks/{id}` returns one webhook view, or 404 with code `NOT_FOUND` when the receiver returns 404.
- A webhook view is the stored event plus `resource`, `action`, and `subjectId`.
- `resource` is the event type before the dot. `action` is the part after it, such as `created` or `status-changed`.
- `subjectId` is `data.id`, or `data.order.id` for `order.status-changed`.
- `GET /v1/summary` calls the receiver list with `limit` 1. It returns `total`, `byEventType`, and `lastReceivedAt`, which is `null` for an empty store.
- These faults get 502 with code `UPSTREAM_ERROR` and a fixed message:
  - A receiver reply other than 200 or 404.
  - A network fault, or no reply within 2 s.
- No BFF reply holds the read token. The request log redacts `authorization`.
- If `BFF_ALLOWED_ORIGIN` holds an origin, replies carry `Access-Control-Allow-Origin` for that origin only. Without it, replies carry no CORS header.

## Acceptance Criteria

- [ ] AC-1: Views and summary
  - Given a receiver fake with stored `product.created`, `order.status-changed`, and `customer.deleted` events
  - When a site lists webhooks, reads the `order.status-changed` view, and reads the summary
  - Then the views show `resource`, `action`, and `subjectId` such as `order`, `status-changed`, and the order id
  - And the summary shows `total` 3, one per type, and the newest `receivedAt`
- [ ] AC-2: Empty store and unknown id
  - Given a receiver fake with an empty store
  - When a site lists webhooks, reads the summary, and reads id `msg_none`
  - Then the list is `{ "data": [], "nextCursor": null }`, the summary is `{ "total": 0, "byEventType": {}, "lastReceivedAt": null }`, and the read is 404
- [ ] AC-3: Upstream faults and no token
  - Given a receiver fake that replies 500, then one that waits 3 s, then none at all
  - When a site lists webhooks each time
  - Then each reply is 502 with code `UPSTREAM_ERROR`, and no BFF reply or header holds the read token
  - And only the `BFF_ALLOWED_ORIGIN` origin gets an `Access-Control-Allow-Origin` header

## Dependencies

- REQ-504 for the receiver read API.
