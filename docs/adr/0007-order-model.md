---
title: "ADR 0007: orders snapshot prices and follow a status machine"
summary: "An order copies each product's name and price, moves through fixed statuses, and has no delete."
status: "accepted"
component: "core-api"
version: "0.2.0"
---
# ADR-0007 - Orders snapshot prices and follow a status machine

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0007-order-model.md`
**Date:** 2026-12-08T00:18:45Z

## Context

Roadmap row 3 turns each write into an event, and each event type gets its own schema. The order model fixes two of the 11 types: `order.created` and `order.status-changed`. A product can change or vanish after a partner orders it. The order must still show what the customer bought.

## Decision

- An order line copies the product's `name` and `unitPrice` at order time, next to its `productId`.
- The order `total` is the sum of `unitPrice.amount` times `quantity`. All lines share one currency.
- Status starts at `pending`. Allowed moves:
  - `pending` to `paid` or `cancelled`.
  - `paid` to `shipped` or `cancelled`.
  - `shipped` to `delivered`.
- `delivered` and `cancelled` are final.
- `PATCH /api/v1/orders/{id}/status` is the only status write. A move the table forbids returns 409 `INVALID_STATUS_TRANSITION`.
- Orders have no delete and no other update. Cancel takes the place of delete.
- An order holds 1 to 100 lines, and each quantity is 1 to 1000.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Lines hold only `productId` and read the price live | Less data | A price change rewrites past orders | Wrong totals on old orders |
| A free `PATCH` on the whole order | One write route | Any field can change, so events lose meaning | Row 3 needs one clear status-change event |
| Allow `DELETE` on orders | Mirrors the other resources | A deleted order breaks the customer's history | Cancel keeps the record |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Owns the order store and the status rules |
| Row 3 event publisher | Maps the create to `order.created` and each move to `order.status-changed` |

## Consequences

**Positive:**
- Old orders keep their totals after any product change.
- Each status change is one write, so row 3 maps it to one event.

**Negative:**
- An order can't change its lines. A partner cancels and orders again.

**Risks:**
- A total of 100 lines at 1000 units at a high price could pass the safe integer limit. The service rejects a total above `Number.MAX_SAFE_INTEGER` with 422 `VALIDATION_ERROR`.

## Related ADRs

- ADR-0004 - related-to
- ADR-0008 - related-to
