# Build report - 0000048-test-round-2

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 1 | primary | 10 | 602 | 0 |
| P1 Plan | 1 | primary | 12 | 720 | 0 |
| P2 Implement | 8 | primary | 15 | 945 | 3 |
| P3 Validate and Accept | 3 | primary | 13 | 805 | 2 |
| P4 Ship | 0 | primary | 0 | 13 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

---
title: "Build Report - 0000048-test-round-2"
summary: "Agent notes on the phases, parallel work, self-corrections, and rework of test round 2."
---
# Build Report - 0000048-test-round-2

## Phase notes

- P0 sent one subagent to probe the areas that round 1 did not cover. It found 5 new bugs and confirmed every item of backlog 0000052. The baseline held 649 unit and 81 system tests, all passing.
- One subagent wrote the P1 plan set, ADR-0032 to ADR-0034, and the contract changes for the receiver and the BFF.
- P2 ran 8 units with 8 subagents in 3 batches. U2 and U4 started as soon as their single dependency finished.
- The first P2 full suite failed REQ-305 AC-3 by 3 ms with 48 stale Svix applications. It passed after the agent deleted them.
- P3 ran the docs edit pass and the security review in parallel, then one rework subagent for 4 findings. Backlog 0000053 holds the rest.

## Parallelism

- P2 batch 1 ran U1, U3, U5, U6, and U7 in parallel. U2 and U4 overlapped with the end of batch 1. U8 ran last.
- P3 ran the docs edit pass and the security review in parallel with the agent's probe reruns.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

- REQ-1203 (P3, S-001 and S-004): the host check missed the IPv6 translation prefixes and several special ranges. Avoidable. ADR-0033 listed ranges from memory, with no review against the IANA special-purpose registry.
- REQ-1201 (P3, S-003): the page number hook covered `GET` only, and Fastify serves `HEAD` on each `GET` route. Avoidable. The plan named the list routes but not their methods.
- REQ-1204 (P3, S-006): only router errors carried `nosniff` in the receiver and the BFF. Avoidable. Round 1 had already shown that the site sets the header in a hook that covers every reply.

## Improvement suggestions

- P1: an ADR that lists address ranges should check them against the IANA special-purpose registries.
- P1: a requirement that guards a route should name every method that Fastify serves on it, `HEAD` included.
- P2: the clean-clone suite should delete stale Svix applications before REQ-305 runs, as backlog 0000039 suggests.
- P2: a unit should never run Prettier, because the repo has no Prettier config.

## Stops and rework

Stops: none.

- Rework: REQ-1203 (U3-portal-input-limits). Security findings S-001 and S-004.
- Rework: REQ-1201 (U1-core-api-page-numbers). Security finding S-003.
- Rework: REQ-1204 (U4-portal-framework-errors, U5-receiver-framework-errors, U6-bff-framework-errors). Security finding S-006.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 3 (REQ-1204) | 2 | breach |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 1. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 7 | 6 |
| docs | primary | 1 | 0 |
