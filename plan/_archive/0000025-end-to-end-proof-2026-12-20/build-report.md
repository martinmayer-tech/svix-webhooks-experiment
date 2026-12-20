# Build report - 0000025-end-to-end-proof

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 280 | 0 |
| P1 Plan | 1 | primary | 8 | 505 | 0 |
| P2 Implement | 4 | primary | 20 | 1210 | 3 |
| P3 Validate and Accept | 2 | primary | 10 | 644 | 1 |
| P4 Ship | 0 | primary | 0 | 35 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Phase notes

- P0 pulled backlog entry 0000017 into the row and discarded 0000011. The baseline held 572 unit and 69 system tests, all passing.
- One subagent wrote the P1 plan set and ADR-0029.
- P2 ran four units with four subagents. U2 and U3 ran in parallel in batch 2. A refactor moved REQ-901 onto the shared stack class before U4.
- P3 ran two subagents in one parallel batch: the docs edit pass and the security review.
- P4 added the five test-round rows that ADR-0016 sets.

## Parallelism

- P2 batch 2 ran U2 and U3 in parallel. U1 and U4 each ran alone, as the concurrency plan sets.
- P3 ran the docs edit pass and the security review in parallel with the agent's own verification.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

- REQ-901 (P3): the child environment used a denylist, and Chromium got the full runner environment. Avoidable. The REQ-805 support used the same denylist, and the design copied it without review.

## Improvement suggestions

- P0: the design should name an allowlist for any child environment, not a denylist.
- P1: the full-flow write count should come from the referential rules in ADR-0008 before the brief states it.
- P2: a unit that adds a shared helper class should move the earlier spec onto it in the same unit.

## Stops and rework

Stops: none.

- Rework: REQ-901 (U1-full-flow). P3 findings S-001, S-002, S-007, S-008, and S-011.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-901) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 2 | 1 |
| docs | primary | 2 | 0 |
