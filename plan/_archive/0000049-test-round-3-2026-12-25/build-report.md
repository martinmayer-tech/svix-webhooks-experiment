# Build report - 0000049-test-round-3

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 3 | primary | 9 | 590 | 1 |
| P1 Plan | 1 | primary | 11 | 699 | 0 |
| P2 Implement | 5 | primary | 12 | 749 | 2 |
| P3 Validate and Accept | 3 | primary | 17 | 1021 | 2 |
| P4 Ship | 0 | primary | 0 | 11 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

---
title: "Build Report - 0000049-test-round-3"
summary: "Agent notes on the phases, parallel work, self-corrections, and rework of test round 3."
---
# Build Report - 0000049-test-round-3

## Phase notes

- P0 sent three probe subagents in parallel, one per component group. They found 11 new bugs in 4 components. The baseline held 770 unit and 81 system tests, all passing.
- One subagent wrote the P1 plan set and ADR-0035 to ADR-0037. It found that the planned B2 undo could not restore header secrets, and it changed the approach.
- P2 ran 5 units with 5 subagents in 2 batches. The four fix units each owned one workspace, so batch 1 ran with no shared file.
- P3 ran the docs edit pass and the security review in parallel, then one rework subagent for 3 findings. Backlog 0000054 holds the rest.

## Parallelism

- P0 ran the three probes in parallel with the baseline suite.
- P2 batch 1 ran U1 to U4 in parallel. U5 ran last.
- P3 ran the docs edit pass and the security review in parallel with the agent's probe reruns.
- P1 and P4 ran no parallel batch.

## Self-corrections

- REQ-1301 (P3, S-001): the A3 fix gave updates the record's write time but left deletes on the clock. A delete could then carry a time before the last update. Avoidable. The requirement named create and update times, and only the clock for the delete.
- REQ-1302 (P3, S-006): the header list covered the names the probe tried, but missed 4 hop-by-hop names. Avoidable. The plan took the probe's list as complete and checked no header registry.
- REQ-1303 (P3, S-007): the secret check decoded base64 but set no minimum key length. Avoidable. The Svix SDK accepts any length, and the plan copied its rule.

## Improvement suggestions

- P1: a requirement that changes an event time should state the rule for every event type, deletes included.
- P1: a header blocklist should check the IANA header registry for hop-by-hop and control names.
- P1: a key check should set a minimum length from the issuer's key size, not from the SDK's rule.
- Pack: the commit hook's docs advisory misses paths under `src/*/docs/`, so it flags docs commits by mistake.

## Stops and rework

Stops: none.

- Rework: REQ-1301 (U1-core-api-event-outbox). Security finding S-001.
- Rework: REQ-1302 (U2-portal-svix-consistency). Security finding S-006.
- Rework: REQ-1303 (U3-receiver-input-checks). Security finding S-007.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-1301) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 4 | 3 |
| docs | primary | 1 | 0 |
