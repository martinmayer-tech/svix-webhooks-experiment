---
title: "Scope - Test-and-fix round 1"
summary: "In, out, and deferred boundaries for round 1 of the test rounds."
status: "active"
version: "0.10.0"
---
# Scope - Test-and-fix round 1

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Version:** 0.10.0

## In Scope

- `core-api` request edges (REQ-1101): the id hook, two `maximum` limits, the empty JSON body parser, and the 413 and 415 mapping (ADR-0030).
- `core-api` outbox size (REQ-1102): batches split by entry count and by request bytes, with an exported size function.
- Portal URL check (REQ-1103): the stricter `checkUrl` and the normalised `url.href`, plus the `url` description in the portal contract.
- Receiver and BFF ids (REQ-1104): the `EventId` pattern on receipt and on read, and the BFF cursor check (ADR-0031).
- Site client errors (REQ-1105): a 4xx framework error maps to 404 `NOT_FOUND`.
- One failing Vitest test per requirement before its fix, in the owning workspace's `tests/unit/` folder.
- One new `core-api` system spec for the empty `DELETE` body.
- Migration proposal M-004 for the `Money.amount` cap.
- Updates to each changed component's `docs/`, its `component.yml` at 0.10.0, `src/README.md`, the docs indexes, and `product.yml`.

## Out of Scope

- The dispatch delay measurement in backlog entry 0000039. It needs a measurement run. The story map names it as a gap.
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, and 0000046. Later rounds take them. The story map names them as a gap.
- The pack entries 0000030 and 0000038. Both need a pack change.
- Changes to `api-events`, `webhook-dispatcher`, `tracing`, and `end-to-end`. Round 1 found no bug in them.
- New routes, new statuses in any contract, and new settings.
- New system specs beyond the `core-api` empty `DELETE` body spec.
- A shared package for the cursor rule (ADR-0031).

## Deferred

- Nothing deferred.
