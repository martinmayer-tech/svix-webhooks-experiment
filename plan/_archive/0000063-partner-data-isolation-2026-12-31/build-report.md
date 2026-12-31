# Build report - 0000063-partner-data-isolation

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 1 | 98 | 0 |
| P1 Plan | 0 | primary | 0 | 7 | 0 |
| P2 Implement | 1 | primary | 17 | 1042 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- One fresh reviewer ran beside the living docs and a full suite.

## Self-corrections

- The review found that one partner could use up the memory and the outbox that all partners share. The agent added a limit for each partner and a fair drop rule.

## Improvement suggestions

- P1: when a feature lets another party write, plan a limit for each party on every shared store.
- P2: write the migration proposal before the first failing test of a schema change.

## Stops and rework

Stops: none. The review led to one rework of each of REQ-2202, REQ-2203, and REQ-2204.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-2202) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 3 | 3 |
| docs | inline | 1 | 0 |
