---
title: "Build Report - 0000051-test-round-5"
summary: "Agent notes on the phases, parallel work, self-corrections, and rework of test round 5."
---
# Build Report - 0000051-test-round-5

## Phase notes

- P0 sent three probe subagents in parallel: generated tests, claim checks, and full-stack fault injection. They found 12 new bugs in 7 components. The baseline held 896 unit and 81 system tests, all passing.
- One subagent wrote the P1 plan set and ADR-0041 to ADR-0043. It tested the Svix `uid` delete and the stop rule with scratch scripts first.
- P2 ran 8 units with 8 subagents in 2 batches. Batch 1 ran seven units at once, one per workspace. The agent wrote one stop rule for six services before the dispatch, so the copies match.
- P3 ran the docs edit pass and the security review in parallel. The agent and the U4 subagent then fixed five findings at the same time.

## Parallelism

- P0 ran the three probes in parallel with the baseline suite.
- P2 batch 1 ran U1 to U7 in parallel. U8 ran last, beside a U7 rework.
- P3 ran two reviews in parallel with the agent's probe reruns, then two rework streams.
- P1 and P4 ran no parallel batch.

## Self-corrections

- REQ-1502 (P3, S-002 to S-004): the stop rule counted requests and not replies per socket. Avoidable. The agent tested one request per socket and never a pipelined one.
- REQ-1502 (P3): the first rework added one listener for each request on a socket. Avoidable. The U4 subagent found it from a Node warning, and a test now counts the listeners.
- REQ-1504 (P3, S-005): the new settings checks stopped values that worked before. Avoidable. The plan tested each value against the new rule and not against version 0.13.0.
- REQ-1506 (P3, S-001): the undo runner knew only undos that had started. A stop could miss a create still in flight.
- REQ-1507 (P2): the 10 s limit made an old failure clear a newer list more often, so P2 fixed that rule too.

## Improvement suggestions

- P1: a requirement that refuses a value should list the values that worked in the last version.
- P2: shared code that several units copy needs a stress test before the dispatch.
- P3: commit first, then start the suite. One suite run started on a commit that a hook had refused, and the agent had to start it again.

## Stops and rework

Stops: none.

- Rework: REQ-1501 (U1-core-api). The test helper kept the loose id format.
- Rework: REQ-1502 (six units). Security findings S-002 to S-004, then the listener leak.
- Rework: REQ-1504 (five units). Security finding S-005, and one error wording.
- Rework: REQ-1506 (U4-portal). Security finding S-001, and one log field.
- Rework: REQ-1507 (U7-site). Two older page faults that the new limit exposed.

## Inherited failures

Inherited failures: none.
