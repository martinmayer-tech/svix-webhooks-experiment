---
title: "Requirement: REQ-002 - Event emission"
summary: "Each successful core-api write emits exactly one event of the matching type."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-002 - Event emission

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-002
**Priority:** must-have

## User Story

As the platform, I emit one event for each `core-api` write, so that no change goes unseen.

## Functional Requirements

- Each of the 11 writes maps to one event type:

| Write | Status | Event type |
|-------|--------|-----------|
| `POST /api/v1/products` | 201 | `product.created` |
| `PATCH /api/v1/products/{id}` | 200 | `product.updated` |
| `DELETE /api/v1/products/{id}` | 204 | `product.deleted` |
| `POST /api/v1/categories` | 201 | `category.created` |
| `PATCH /api/v1/categories/{id}` | 200 | `category.updated` |
| `DELETE /api/v1/categories/{id}` | 204 | `category.deleted` |
| `POST /api/v1/customers` | 201 | `customer.created` |
| `PATCH /api/v1/customers/{id}` | 200 | `customer.updated` |
| `DELETE /api/v1/customers/{id}` | 204 | `customer.deleted` |
| `POST /api/v1/orders` | 201 | `order.created` |
| `PATCH /api/v1/orders/{id}/status` | 200 | `order.status-changed` |

- The route enqueues the event after the store write, before it sends the response. `Detail.data` holds the same resource as the response body.
- Each event gets a new UUID `id` and an `occurredAt` time.
- A refused write emits nothing. Examples are 404, 409, 422, and a 400 schema error.
- A read emits nothing.

## Acceptance Criteria

- [ ] AC-1: One event per write
  - Given an app with a recording event sink
  - When a test runs each of the 11 writes once
  - Then the sink holds 11 events in order, one of each type, and each passes `validateEvent`
- [ ] AC-2: Data matches the response
  - Given an app with a recording event sink
  - When a test creates an order and moves it to `paid`
  - Then `order.created` data equals the 201 body, and `order.status-changed` holds `previousStatus` `pending` and `status` `paid`
- [ ] AC-3: Refused writes
  - Given an app with a recording event sink
  - When a test sends a duplicate category slug, an order for an unknown customer, and a move from `pending` to `delivered`
  - Then the responses are 409, 422, and 409, and the sink holds no event

## Dependencies

- REQ-001 for the types and the validator. REQ-003 drains what this requirement enqueues.
