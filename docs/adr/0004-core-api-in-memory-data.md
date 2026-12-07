---
title: "ADR 0004: core-api owns its data in memory"
summary: "core-api owns the products store and holds it in memory, with no database."
status: "accepted"
component: "core-api"
version: "0.1.0"
---
# ADR-0004 - core-api owns its data in memory

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0004-core-api-in-memory-data.md`
**Date:** 2026-12-07T22:38:58Z

## Context

The north star allows no database besides the one Svix needs. Data can be fake or in memory. Later rows add categories, customers, and orders to the same component.

## Decision

- `core-api` owns products, and later categories, customers, and orders.
- It holds them in a `Map` per resource behind a store interface. A restart clears them.
- No other component writes this data. Others read it through the REST API.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| SQLite file | Survives restarts | A second database | Breaks the north-star limit |
| Share the Svix Postgres | Durable | Writes into data that Svix owns | Breaks the data ownership rule |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Sole owner of catalogue and order data |

## Consequences

**Positive:**
- No migrations and no database in tests.

**Negative:**
- A restart loses every record.

**Risks:**
- Memory grows without bound under load. The proof runs short sessions only.

## Related ADRs

- ADR-0001 - related-to
