# Build report - 0000019-core-api-catalogue-and-orders

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 146 | 0 |
| P1 Plan | 0 | primary | 3 | 230 | 0 |
| P2 Implement | 5 | primary | 13 | 818 | 3 |
| P3 Validate and Accept | 1 | primary | 2 | 123 | 0 |
| P4 Ship | 0 | primary | 0 | 6 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- P2 ran 3 batches from the concurrency plan. U2-system-tests ran as a subagent beside the U3-living-docs and U6-contract-tidy units.
- The U1 track ran its test-writer, implementer, refactor, and reviewer one after another, because each step needs the last.
- P3 ran the docs edit subagent beside the clean-clone suite and the verification probe.
- P0, P1, and P4 ran in sequence with no batches.

## Self-corrections

- P3 verify cycle 1: the probe sent a JSON content type with an empty `DELETE` body, and Fastify returned 400. Avoidable: yes, if the probe had sent the header only with a body. Backlog 0000033 records the server behaviour.

## Stops and rework

Stops: none. Rework: none.

## Improvement suggestions

- P1: plan a test for each NFR in the execution plan. NFR-003 had no requirement, so no unit test covered it until U7.
- P2: brief the test-writer on the plan's NFR table as well as the requirement files.
- P2: the cheaper tier handled the U1 track with no rework, so the agent keeps it for code units of this size.

## Inherited failures

Inherited failures: none.

## Known check findings

- `pack-tests` fails in this repo on 4 pack self-tests, as on PR 3. The human accepted it for PR 3. Backlog 0000030 tracks it, and North Star owns the fix.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 0 | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | cheaper | 2 | 0 |
| code | inline | 1 | 0 |
| content | inline | 1 | 0 |
| docs | inline | 1 | 0 |
| test | cheaper | 2 | 0 |
