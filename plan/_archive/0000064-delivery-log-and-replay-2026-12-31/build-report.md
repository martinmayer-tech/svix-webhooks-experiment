# Build report - 0000064-delivery-log-and-replay

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 7 | 446 | 0 |
| P1 Plan | 0 | primary | 1 | 67 | 0 |
| P2 Implement | 1 | primary | 24 | 1490 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- One fresh reviewer ran beside the living docs.

## Self-corrections

- A test on real Svix showed that a malformed cursor crashes a request handler there. The portal now refuses it.
- The review found that a failed replay ends the automatic retries. The agent added a guard, a warning, and a test on real Svix.

## Improvement suggestions

- P0: probe what a third-party call does when it fails, not only when it works.

## Stops and rework

Stops: none. The build led to one rework of REQ-2301. The review led to one more, and one of REQ-2303.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-2301) | 2 | ok |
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
