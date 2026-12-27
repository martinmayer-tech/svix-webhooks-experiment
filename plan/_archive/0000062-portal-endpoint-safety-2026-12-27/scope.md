---
title: "Scope - Portal endpoint safety"
summary: "In, out, and deferred boundaries for portal endpoint safety."
status: "active"
version: "0.20.0"
---
# Scope - Portal endpoint safety

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Version:** 0.20.0

## In Scope

- A DNS check of each endpoint host, and `PORTAL_ALLOW_PRIVATE_HOSTS` (ADR-0050).
- A reissue in two writes (ADR-0051).
- The `disabled` field, the page label, the undo cap, the reply headers, the input rules, and the log lines.

## Out of Scope

- A second check of endpoints that the portal already stored.
- A way to enable an endpoint again.
- Two reissues at the same time for one partner. The last write wins, as before.

## Deferred

- One deadline for a whole stop. Blocked until a deployment needs a stop under 10 s with an open body and no collector.
- Stale numbers on the site after a late failure. Blocked until the site gains its next change.
