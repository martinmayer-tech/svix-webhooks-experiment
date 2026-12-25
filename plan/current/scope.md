---
title: "Scope - Test-and-fix round 3"
summary: "In, out, and deferred boundaries for round 3 of the test rounds."
status: "active"
version: "0.12.0"
---
# Scope - Test-and-fix round 3

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Version:** 0.12.0

## In Scope

- `core-api` event outbox (REQ-1301): the docs drop the cross-batch order claim. `close()` counts the batch in flight, and each event carries its write time (ADR-0035).
- Portal and Svix consistency (REQ-1302): nine more reserved header names and the `x-amzn-` prefix. An undo on auth change and onboarding, and a 502 on event types (ADR-0036).
- Receiver input checks (REQ-1303): the signing secret body check at start-up and the timestamp pattern check after the signature (ADR-0037).
- BFF settings and summary (REQ-1304): the receiver URL user part check and the summary 400 mapping (ADR-0037).
- The portal contract at version 0.12.0 with the event types 502, as `openapi-spec.yaml` holds it.
- One failing Vitest test per requirement before its fix, in the owning workspace's `tests/unit/` folder.
- Updates to each changed component's `docs/`, its `component.yml` at 0.12.0, the docs indexes, and `product.yml`.

## Out of Scope

- Event order across a retry at EventBridge. EventBridge keeps no order, and ADR-0035 records the choice. The story map names it as a gap.
- Restoring old Svix header values after a failed auth change. The portal never reads a header value back (ADR-0018). The story map names it as a gap.
- Edits to archived plan files, such as the REQ-1102 text. ADR-0035 refines the claim instead.
- The dispatch delay measurement in backlog entry 0000039. It needs a measurement run. The story map names it as a gap.
- The hardening entries 0000029, 0000037, 0000040, 0000042, 0000043, 0000045, 0000046, and 0000053. Later rounds take them.
- The pack entries 0000030 and 0000038. Both need a pack change.
- Changes to `api-events`, `partner-site`, `tracing`, `webhook-dispatcher`, and `end-to-end`. Round 3 found no bug in them.
- Header names that Svix may refuse beyond the probe list. ADR-0036 records the risk.
- New routes, new settings, and new system specs.

## Deferred

- Nothing deferred.
