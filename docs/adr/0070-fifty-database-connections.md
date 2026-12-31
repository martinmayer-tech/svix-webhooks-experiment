---
title: "ADR 0070: Svix opens at most 50 database connections"
summary: "The default of 100 is more than the smallest Amazon RDS database takes."
status: "accepted"
component: "aws-hosting"
version: "0.28.0"
---
# ADR-0070 - Svix opens at most 50 database connections

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Component:** aws-hosting
**Decided by:** agent
**File:** `docs/adr/0070-fifty-database-connections.md`
**Date:** 2026-12-31T16:03:04Z

## Context

Svix opens up to 100 database connections by default. In a drill with 1,000 partners it used them all, and PostgreSQL refused the next client. Amazon RDS sets the limit from the memory of the database. A `db.t4g.micro` with 1 GB gets about 80.

## Decision

- `system.yaml` sets `SVIX_DB_POOL_MAX_SIZE` to 50.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Raise the limit of the database | More connections | Each one takes memory that a small database lacks | The capacity stays the same with 50 |
| A larger database | Room for 100 | More cost each month | The hub task reaches its limit first |

## Affected Components

| Component | Impact |
|-----------|--------|
| aws-hosting | One more setting of the Svix container |

## Consequences

**Positive:**
- An operator can log in to the database under load.

**Negative:**
- A much larger hub task needs a higher number.

**Risks:**
- The number for Amazon RDS comes from its formula, and nobody has checked it on AWS.

## Related ADRs

- ADR-0063 - amends
