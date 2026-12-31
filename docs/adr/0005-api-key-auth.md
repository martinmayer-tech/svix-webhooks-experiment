---
title: "ADR 0005: API key auth for core-api"
summary: "Partners call core-api with an API key in the x-api-key header, checked in constant time."
status: "accepted"
component: "core-api"
version: "0.1.0"
---
# ADR-0005 - API key auth for core-api

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0005-api-key-auth.md`
**Date:** 2026-12-07T22:38:58Z

## Context

The API standard needs auth on every route unless the contract marks it public. Partners are servers, not people. The proof needs no user accounts.

## Decision

- Each `/api/v1/` call needs an `x-api-key` header that matches one key in `CORE_API_KEYS`.
- The check hashes both values with SHA-256 and compares with `crypto.timingSafeEqual`.
- The code holds no default key. The service refuses to start with no key.
- `/health` and `/openapi.yaml` are public.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| OAuth2 client credentials | Standard for partner APIs | Needs an auth server | Too heavy for the proof |
| JWT signed by a shared secret | Stateless, expiry | Partners must mint tokens | No gain over a key here |
| No auth | Fewer steps | Breaks the API standard | Rejected |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | Adds an auth hook to every `/api/v1/` route |

## Consequences

**Positive:**
- Partners need one header and no token flow.

**Negative:**
- Keys never expire. Rotation means a restart with a new list.

**Risks:**
- A leaked key grants full access until rotation.

## Related ADRs

- ADR-0003 - related-to

## Revision

2026-12-31: ADR-0054 adds partner keys. A key in `CORE_API_KEYS` is an operator key and reaches every record. A key in `CORE_API_PARTNER_KEYS` reaches the records of one partner.
