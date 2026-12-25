# Build report - 0000050-test-round-4

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 3 | primary | 16 | 991 | 1 |
| P1 Plan | 1 | primary | 10 | 652 | 0 |
| P2 Implement | 7 | primary | 17 | 1059 | 2 |
| P3 Validate and Accept | 3 | primary | 19 | 1187 | 2 |
| P4 Ship | 0 | primary | 0 | 1 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

---
title: "Build Report - 0000050-test-round-4"
summary: "Agent notes on the phases, parallel work, self-corrections, and rework of test round 4."
---
# Build Report - 0000050-test-round-4

## Phase notes

- P0 sent three probe subagents in parallel, one per layer: transport and races, real processes, and the partner flow with real Svix. They found 9 new bugs in 6 components. The baseline held 834 unit and 81 system tests, all passing.
- One subagent wrote the P1 plan set and ADR-0038 to ADR-0040. It confirmed that Svix SDK 2.11.2 takes `numRetries: 0`, so the plan needed no wrapper.
- P2 ran 7 units with 7 subagents in 2 batches. Batch 1 ran six units at once, one per workspace.
- U5 found that Node answers a missing `Host` before the client error handler. The agent passed its approach to U4 and U6, so the three services match.
- P3 ran the docs edit pass and the security review in parallel, then one rework subagent for 3 findings. Backlog 0000055 holds two behaviours that no rule bounds yet.

## Parallelism

- P0 ran the three probes in parallel with the baseline suite.
- P2 batch 1 ran U1 to U6 in parallel. U7 ran last.
- P3 ran the docs edit pass and the security review in parallel with the agent's probe reruns.
- P1 and P4 ran no parallel batch.

## Self-corrections

- REQ-1402 (P3, S-001): the 5 s bound covered each Svix call, but a page loop could still call Svix without end. Avoidable. The requirement bounded the call and not the loop around it.
- REQ-1403 (P3, S-002): the poll loop fix used `describeThrown`, but the delete catch kept the old `.message` read. Avoidable. The unit fixed the one catch that the probe hit and searched for no others.
- REQ-1401 (P3, S-003): the start failure line passed the resolver message through, and that message echoed `HOST`. Avoidable. The requirement named the message shape but not its source.

## Improvement suggestions

- P1: a requirement that bounds a remote call should also bound any loop that repeats the call.
- P2: a unit that fixes one error-handling pattern should grep its workspace for every copy of it.
- P2: parallel units in one working tree should commit with `git commit --only`. U1's commit took in U6's staged files.
- Pack: the subagent rules file should name `git commit --only` for runs with parallel units.

## Stops and rework

Stops: none.

- Rework: REQ-1402 (U2-dispatcher-svix-and-robustness, U3-portal-bounded-svix). Security finding S-001.
- Rework: REQ-1403 (U2-dispatcher-svix-and-robustness). Security finding S-002.
- Rework: REQ-1401 (U1-core-api-input-and-settings). Security finding S-003.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-1402) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 9 | 4 |
| docs | primary | 1 | 0 |
