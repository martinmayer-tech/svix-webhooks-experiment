---
title: "Scope - Test-and-fix round 2"
summary: "In, out, and deferred boundaries for round 2 of the test rounds."
status: "active"
version: "0.11.0"
---
# Scope - Test-and-fix round 2

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Version:** 0.11.0

## In Scope

- `core-api` page numbers (REQ-1201): a raw text check on `limit` and `offset` before the schema check (ADR-0034).
- `core-api` oversized event (REQ-1202): the outbox drops an entry over 262,144 bytes on arrival and logs it once (ADR-0034).
- Portal input limits (REQ-1203): code point counts for the partner name and the endpoint description, and the private host check (ADR-0033). The `url` description in the portal contract names the rule.
- Framework error envelopes (REQ-1204): a router error handler in the portal, the receiver, and the BFF, and the `core-api` envelope in the dispatcher (ADR-0032).
- A `400` reply on the receiver `GET /v1/events/{id}` and the BFF `GET /v1/webhooks/{id}`, with both contracts at 0.11.0. This departs from the brief, which said no contract gains a status.
- One failing Vitest test per requirement and workspace before its fix, in the owning workspace's `tests/unit/` folder.
- Updates to each changed component's `docs/`, its `component.yml` at 0.11.0, `src/README.md`, the docs indexes, and `product.yml`.

## Out of Scope

- A DNS lookup for an endpoint name that resolves to a private address. The Svix subnet blocklist guards names. The story map names it as a gap.
- The dispatch delay measurement in backlog entry 0000039. It needs a measurement run. The story map names it as a gap.
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046. Later rounds take them. The story map names them as a gap.
- The pack entries 0000030 and 0000038. Both need a pack change.
- Changes to `api-events`, `partner-site`, `tracing`, and `end-to-end`. Round 2 found no bug in them.
- A code point count for the portal `url` limit. The stored `href` is ASCII, and its own length check bounds it.
- A shared error package across services (ADR-0032).
- New routes, new settings, and new system specs.

## Deferred

- Nothing deferred.
