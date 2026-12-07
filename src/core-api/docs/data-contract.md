---
title: "Data Contract: Core API"
summary: "The shape of the data that core-api owns and holds in memory."
status: "active"
version: "0.1.0"
---
# Data Contract - Core API

**Skill:** [implement](../../../.claude/skills/ravintio-implement/SKILL.md)
**Component:** core-api
**Feature:** 0000018-walking-skeleton
**Owner:** core-api
**Schema Version:** 0.1.0

> This file defines the data that `core-api` owns. The store is an in-memory `Map` per resource (ADR-0004). It holds no tables.

## Tables

### products (in-memory map)

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|------------|
| id | UUID v4 string | no | `crypto.randomUUID()` | PK, map key |
| name | string | no | none | 1 to 200 characters |
| description | string | yes | none | up to 2000 characters |
| sku | string | yes | none | `^[A-Z0-9-]{1,40}$` |
| price.amount | integer | no | none | 0 or more, minor units |
| price.currency | string | no | none | `^[A-Z]{3}$` |
| createdAt | ISO-8601 string | no | the time of create | set once |
| updatedAt | ISO-8601 string | no | the time of create | set on each update |

**Indexes:**
- The map key `id`. The list sorts by `createdAt`, then `id`.

**Relationships:**
- None in this slice.

## Invariants

- `updatedAt` is never earlier than `createdAt`.
- Only `core-api` writes this data.

## Migration History

| ID | Version | Description | Status | Destructive |
|----|---------|------------|--------|------------|
| M-001 | 0.1.0 | Initial in-memory shape | applied | no |
