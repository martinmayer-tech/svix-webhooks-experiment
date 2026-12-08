---
title: "Requirement: REQ-004 - Orders create and read"
summary: "Place an order with a price snapshot, then read and list orders."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-004 - Orders create and read

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-004
**Priority:** must-have

## User Story

As a partner developer, I place, read, and list orders and change their status, so that I can track each one.

## Functional Requirements

- `POST /api/v1/orders` takes `customerId` and `lines`, a list of 1 to 100 items of `productId` and `quantity` from 1 to 1000.
- The service copies each product's `name` and `price` into the line as `name` and `unitPrice`. It sets `lineTotal` and the order `total`.
- The new order has status `pending` and returns 201 with a UUID `id`, `createdAt`, and `updatedAt`.
- `GET /api/v1/orders/{id}` returns 200, or 404 `NOT_FOUND`.
- `GET /api/v1/orders` pages with `limit` and `offset` and filters by an optional `customerId`.

## Acceptance Criteria

- [ ] AC-1: Price snapshot
  - Given a product priced 250 GBP
  - When the client orders 3 of it and then changes the product price to 300
  - Then the order line keeps `unitPrice` 250 and `lineTotal` 750, and the total is 750
- [ ] AC-2: Total across lines
  - Given 2 products priced 100 and 250 GBP
  - When the client orders 2 of the first and 1 of the second
  - Then the order total is 450 GBP and the status is `pending`
- [ ] AC-3: Filter by customer
  - Given 2 orders for customer A and 1 for customer B
  - When the client lists orders with `customerId` set to A
  - Then the page holds 2 orders and `total` 2

## Dependencies

- REQ-003 for customers. REQ-006 for the reference and currency errors. ADR-0007.
