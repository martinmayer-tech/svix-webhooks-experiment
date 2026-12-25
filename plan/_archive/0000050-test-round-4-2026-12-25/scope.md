---
title: "Scope - Test-and-fix round 4"
summary: "In, out, and deferred boundaries for round 4 of the test rounds."
status: "active"
version: "0.13.0"
---
# Scope - Test-and-fix round 4

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Version:** 0.13.0

## In Scope

- `core-api` input and settings (REQ-1401): the charset and fatal UTF-8 checks, the early 404, and the `PORT` and `HOST` rules (ADR-0040).
- Bounded Svix calls (REQ-1402): one try of at most 5 s per SDK call in the dispatcher and the portal (ADR-0038).
- Dispatcher robustness (REQ-1403): the early 404 and a poll loop that survives any thrown value.
- Site late replies (REQ-1404): each site reply counts only while its request is the latest, and an error state cancels every open request.
- Raw HTTP errors (REQ-1405): a client error handler in the site, the BFF, and the receiver (ADR-0039).
- One failing Vitest test per requirement half before its fix, in the owning workspace's `tests/unit/` folder.
- Updates to each changed component's `docs/`, its `component.yml` at 0.13.0, the docs indexes, and `product.yml`.

## Out of Scope

- A bound on the stop time while a keep-alive socket stays open. No rule sets one. The story map names it as a gap.
- A page timeout on the site when the BFF never answers. The brief rules it out. The story map names it as a gap.
- The security findings in backlog 0000053 and 0000054, and the BFF time field check. Round 5 takes them. The story map names it as a gap.
- The dispatch delay measurement in backlog 0000039. It needs a measurement run.
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046. Round 5 takes them.
- The pack entries 0000030 and 0000038. Both need a pack change.
- A client error handler in `core-api`, the dispatcher, and the portal. The probe found no such fault there. ADR-0039 records the choice.
- Changes to `api-events`, `tracing`, and `end-to-end`. Round 4 found no bug in them.
- Contract changes, new routes, new settings, new dependencies, and new system specs.

## Deferred

- Nothing deferred.
