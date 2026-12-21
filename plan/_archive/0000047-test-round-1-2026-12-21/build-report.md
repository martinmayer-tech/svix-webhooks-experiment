# Build report - 0000047-test-round-1

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 1 | primary | 10 | 650 | 0 |
| P1 Plan | 1 | primary | 13 | 808 | 0 |
| P2 Implement | 7 | primary | 15 | 924 | 3 |
| P3 Validate and Accept | 3 | primary | 20 | 1206 | 2 |
| P4 Ship | 0 | primary | 0 | 16 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

---
title: "Build Report - 0000047-test-round-1"
summary: "Agent notes on the phases, parallel work, self-corrections, and rework of test round 1."
---
# Build Report - 0000047-test-round-1

## Phase notes

- P0 probed all 8 components with 9 scripts and found 7 new bugs. It pulled in backlog entries 0000031, 0000032, and 0000033. The baseline held 582 unit and 78 system tests, all passing.
- One subagent wrote the P1 plan set, ADR-0030, ADR-0031, and migration M-004.
- P2 ran 7 units with 7 subagents in 3 batches. Batch 1 ran 5 fix units in parallel, one per workspace.
- P3 ran the docs edit pass and the security review in parallel, then one rework subagent for 5 fixes.
- P3 filed backlog entry 0000052 for the open findings and the services that round 1 did not probe for bad URLs.

## Parallelism

- P2 batch 1 ran U1, U3, U4, U5, and U6 in parallel. U2 waited for U1 because both edit `core-api`. U7 ran last to record what U1 to U6 built.
- P3 ran the docs edit pass and the security review in parallel with the agent's probe reruns.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

- REQ-1101 and REQ-1105 (P3): a broken percent code reached `frameworkErrors` and skipped the error handler. Avoidable. The P0 probe sent the bad URL to the site only and did not flag its 400.
- REQ-1103 (P3, S-001): the length cap checked the raw text, not the stored `href`. Avoidable. The design changed the stored form without moving the cap.
- REQ-1104 (P3, S-006): the BFF kept the 100-character parameter limit that U4 found in the receiver. Avoidable. U4's deviation named the limit but not the BFF.
- REQ-1104 (P3): the REQ-506 test helper read the clock twice. Not avoidable from this run's design. The race came from row 6 and surfaced by chance.

## Improvement suggestions

- P0: a probe should send a broken percent code to every service, since Fastify routes it outside the error handler.
- P1: when a design changes a stored form, the plan should move every limit to the stored form.
- P2: a unit that logs a framework-default deviation should name every service that shares the default.
- P2: concurrent units should leave the time out of `build-log-phase.mjs line` text, because the script adds one.

## Stops and rework

Stops: none.

- Rework: REQ-1105 (U6-site-errors). A broken percent code returned the raw Fastify 400.
- Rework: REQ-1101 (U1-core-api-edges). A broken percent code returned the Fastify body, not the error envelope.
- Rework: REQ-1104 (U4-receiver-ids). The receiver moved `maxParamLength` into `routerOptions`, and its test helper reads the clock once.
- Rework: REQ-1104 (U5-bff-cursor). Security finding S-006.
- Rework: REQ-1103 (U3-portal-url). Security finding S-001.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 3 (REQ-1104) | 2 | breach |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 1. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 6 | 6 |
| docs | primary | 1 | 0 |
