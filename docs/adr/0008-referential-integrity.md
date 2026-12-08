---
title: "ADR 0008: core-api checks references and refuses orphaning deletes"
summary: "A missing reference returns 422, and a delete that would orphan data returns 409."
status: "proposed"
component: "core-api"
version: "0.2.0"
---
# ADR-0008 - core-api checks references and refuses orphaning deletes

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0008-referential-integrity.md`
**Date:** 2026-12-08T00:18:45Z

## Context

Products point at categories, and orders point at customers and products. The stores live in memory with no database to enforce keys (ADR-0004). Row 3 emits one event per write, so a delete that cascades would emit events that no partner asked for.

## Decision

- A body that names a missing `categoryId`, `customerId`, or `productId` returns 422 `REFERENCE_NOT_FOUND`. `details` names the field.
- Deleting a category that a product references returns 409 `CONFLICT`.
- Deleting a customer that an order references returns 409 `CONFLICT`.
- Deleting a product never fails for orders, because order lines hold a snapshot (ADR-0007).
- A second category with the same `slug`, or a second customer with the same `email`, returns 409 `CONFLICT`. The email check ignores case.
- The service checks before it writes, so a refused request changes nothing.
- The data shape change is additive: three new maps and an optional product `categoryId`. The agent applies it as migration M-002, per `src/core-api/docs/migrations/proposed-catalogue-and-orders.md`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Cascade deletes | A delete always works | One call emits many unasked events in row 3 | Hidden side effects |
| Set the reference to null on delete | A delete always works | Products lose their category without a write of their own | Silent data change |
| 404 for a missing reference in a body | A familiar code | 404 means the URL target is missing | 422 names a body problem |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Holds the reference checks across its own stores |

## Consequences

**Positive:**
- Each write changes one record, so each maps to one event in row 3.
- A partner sees why a delete failed.

**Negative:**
- A partner must move or delete products before it deletes their category.

**Risks:**
- Two requests could race between the check and the write. Node runs each handler to the end with no `await` between them, so none can interleave.

## Related ADRs

- ADR-0004 - related-to
- ADR-0007 - related-to
