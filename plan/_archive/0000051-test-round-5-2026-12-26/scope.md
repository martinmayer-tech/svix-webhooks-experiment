---
title: "Scope - Test-and-fix round 5"
summary: "In, out, and deferred boundaries for round 5, the last of the test rounds."
status: "active"
version: "0.14.0"
---
# Scope - Test-and-fix round 5

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Version:** 0.14.0

## In Scope

- Strict ids (REQ-1501): a plain 36-character `uuid` format in `core-api` and `api-events`.
- Bounded queue and stop (REQ-1502): a limit on each SQS call in the dispatcher, and one stop rule in all six services (ADR-0041).
- Same errors everywhere (REQ-1503): the client error handler in `core-api`, the dispatcher, and the portal. The early 404 goes into the portal, the BFF, and the receiver.
- Settings that can work (REQ-1504): start checks for `HOST`, `SVIX_SERVER_URL`, and each token (ADR-0043).
- Portal request bodies (REQ-1505): strict UTF-8, and a call with no body.
- Portal lost replies (REQ-1506): an undo by a random Svix `uid`, and a log line for each failed undo (ADR-0042).
- Site fetch limit (REQ-1507): 10 s for each page fetch.
- One failing Vitest test per fix before the fix, in the owning workspace's `tests/unit/` folder.
- Updates to the `docs/` of each changed component, its `component.yml` at 0.14.0, the docs indexes, and `product.yml`.
- The `webhook-dispatcher` entry in the `fastify` row of `docs/architecture-overview.md`, and the removal of backlog entry 0000055.

## Out of Scope

- A guarantee of event order. ADR-0035 states that delivery keeps none. The story map names it as a gap.
- The open entries 0000029, 0000037, 0000039, 0000040, 0000042, 0000043, 0000045, 0000046, 0000053, and 0000054. They do not fit the budget. The story map names them as a gap.
- The pack entries 0000030 and 0000038. Both need a pack change.
- A portal create that Svix applies after the last undo try. ADR-0042 states the case.
- A shorter stop for a dispatcher that holds a batch while SQS hangs. ADR-0041 states the case.
- Checks for `SQS_ENDPOINT`, `SQS_QUEUE_URL`, and `CORE_API_KEYS`. The probe found no fault in them.
- Changes to `tracing` and `end-to-end`. Round 5 found no bug in them.
- Contract changes, new routes, new settings, new dependencies, and new system specs.

## Deferred

- Nothing deferred.
