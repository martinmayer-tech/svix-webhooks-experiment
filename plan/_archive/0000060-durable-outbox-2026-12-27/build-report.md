# Build report - 0000060-durable-outbox

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 1 | 117 | 0 |
| P1 Plan | 0 | primary | 0 | 21 | 0 |
| P2 Implement | 1 | primary | 22 | 1335 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- The security review ran beside the docs work. The baseline suite ran beside the first tests.
- Units U1 to U3 ran one after another, because each one depends on the last.
- P0, P1, P3, and P4 ran no parallel batch.

## Self-corrections

None in P3.

## Improvement suggestions

- P0: a design for a file should state what a start does when the disk is full.
- P2: a test of a retry loop needs a call limit. One test ran for ever on the old code.

## Stops and rework

Stops: none.

- Rework: REQ-1901, REQ-1902, REQ-1903 (U1-outbox-file). The security review found faults at start, in the guard, and in the retry rule.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 0 | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

The real highest rework count is 1. The agent's rework line named three requirements, and the script counts a line with one.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 2 | 0 |
| docs | inline | 1 | 0 |
