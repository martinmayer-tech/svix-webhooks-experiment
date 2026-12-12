---
title: "Backlog Entry: 0000040 - Harden the partner portal before production"
summary: "The P3 security review left five medium and low portal findings open. Each suits a local proof but needs action before production."
status: "open"
priority: "medium"
theme: "security"
---
# Backlog Entry: 0000040 - Harden the partner portal before production

**Source feature:** 0000022-partner-portal
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-12

---

## Problem

The P3 security review of `partner-portal` found no critical or high issue. It left these findings open:

- S-001, medium: the portal serves plain HTTP. A reachable `HOST` exposes tokens.
- S-002, medium: no rate limit applies to the auth routes. A well-formed fake token costs one Svix read.
- S-004, low: replies that carry a token or a signing secret lack `Cache-Control: no-store`.
- S-005, low: JSON replies and `/openapi.yaml` lack `nosniff`. The page policy lacks `base-uri` and `form-action`.
- S-007, low: the reserved header list lacks `Cookie`, `Forwarded`, `X-Forwarded-For`, `X-Real-IP`, `Via`, and `Expect`.

S-003, the unmasked custom key header in Svix, stays with risk R-009.

## Suggested Action

- Put TLS in front of the portal, or refuse a non-loopback `HOST` without it.
- Add a rate limit to the auth routes, in line with backlog entry 0000029.
- Add `no-store` to secret replies and `nosniff` to every reply. Add `base-uri 'none'` and `form-action 'self'` to the page policy.
- Widen the reserved header list.

## Observable condition

A new security review of `partner-portal` lists S-001, S-002, S-004, S-005, and S-007 as mitigated.

## Why Deferred

The design keeps rate limiting out of scope, and the north star asks for a local proof. The test rounds after row 8 own production hardening (ADR-0016).
