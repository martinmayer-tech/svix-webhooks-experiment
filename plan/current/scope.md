---
title: "Scope - Partner receiver and BFF"
summary: "In, out, and deferred boundaries for the partner receiver and BFF slice."
status: "active"
version: "0.6.0"
---
# Scope - Partner receiver and BFF

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0

## In Scope

- A new `src/partner-receiver` service with its contract, manifest, and docs.
- A new `src/partner-bff` service with its contract, manifest, and docs.
- The four auth header checks from ADR-0018, in constant time.
- Svix signature and timestamp checks with the `svix` SDK `Webhook` class.
- The repeat `svix-id` check, the `api-events` schema check, and a capped in-memory store.
- A read API on the receiver that needs the read token.
- BFF webhook views, a summary, and 502 replies for upstream faults.
- Unit tests for both services.
- Playwright system tests against a real Svix server, through endpoints the portal registers.
- A CI check that the host-network Svix step serves the new system tests.
- A Mac run guide section for the receiver and BFF.
- Updates to the living docs.

## Out of Scope

- The partner web page. Roadmap row 0000041 builds it. The story map names it as a gap.
- User sign-in on the BFF. The story map names it as a gap.
- Events kept across a receiver restart, or any store beyond memory. The story map names it as a gap.
- Tracing. Roadmap row 8 adds it.
- Rate limiting of the receiver or the BFF.
- Changes to `core-api`, `api-events`, `webhook-dispatcher`, and `partner-portal` code.
- Any database besides the Svix PostgreSQL.

## Deferred

- Nothing deferred.
