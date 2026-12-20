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
