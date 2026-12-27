# Build report - 0000062-portal-endpoint-safety

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 1 | 113 | 0 |
| P1 Plan | 0 | primary | 0 | 49 | 0 |
| P2 Implement | 1 | primary | 15 | 931 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- One fresh reviewer ran beside the living docs and the first full suite.

## Self-corrections

- The review found that two staged hashes could drop a token in use. The agent raised the cap and added the failing case as a test.

## Improvement suggestions

- P1: check that the plan commit exists before P2 opens. The prose hook refused it over one long sentence, and the agent missed that. The plan reached git with the first code commit, and the agent corrected the P1 end time in the build log.
- P1: when a design holds a cap, test it with more faults in a row than the cap.

## Stops and rework

Stops: none. The review led to one rework of each of REQ-2101, REQ-2103, and REQ-2107.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-2101) | 2 | ok |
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
