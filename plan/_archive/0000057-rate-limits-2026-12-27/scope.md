---
title: "Scope - Rate limits on the public APIs"
summary: "In, out, and deferred boundaries for the rate limits."
status: "active"
version: "0.15.0"
---
# Scope - Rate limits on the public APIs

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Version:** 0.15.0

## In Scope

- One limiter module, copied into `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0045).
- A request limit per address and per identity, and a failed auth limit per address.
- The 429 reply in each contract, with `Retry-After`.
- Two settings, their checks, and their docs.
- Higher limits in the system-test configs that send more than the defaults allow.

## Out of Scope

- A limit on `POST /webhooks` in the receiver. Svix sends for every partner from one address, so a limit there could block real events.
- The dispatcher and the partner site. The dispatcher serves only `/health`, and the site serves static files.
- Counts shared between instances of one service. The story map names it as a gap.
- A message in the partner site for a 429. The site shows its general error.

## Deferred

- Trust in `X-Forwarded-For`. Blocked until a deployment puts a proxy in front of a service. Without it, all callers behind a proxy share one count.
