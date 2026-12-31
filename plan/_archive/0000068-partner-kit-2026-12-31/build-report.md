# Build report - 0000068-partner-kit

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 156 | 0 |
| P1 Plan | 0 | primary | 0 | 1 | 0 |
| P2 Implement | 2 | primary | 17 | 1025 | 0 |
| P3 Validate and Accept | 1 | primary | 5 | 326 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000068-partner-kit

## Parallelism

- One fresh agent followed the page as a partner while another one reviewed the code. The agent wrote the docs in that time.
- One fresh agent edited the docs during the clean clone.

## Self-corrections

- The Java and PHP samples had one serious fault each. The review found them by running hostile requests. This was avoidable.
- The first repeat test sent its deliveries one after the other, so it missed the race in two samples.
- The agent wrote the samples and the page before their tests ran. Broken checks then showed that the tests can fail.
- The agent closed P1 before the plan set had a commit. The build log holds a correction.
- The agent put a row into a table of the Mac guide that a test limits to the north-star items.

## Improvement suggestions

- P2: for code that others copy, test stalled, chunked, and simultaneous requests from the start.
- P2: run PHP with `-n` in tests, because the settings of the host can hide a fault.

## Stops and rework

Stops: none. The build log holds one rework line: 9 review points and 6 trial points.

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

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| unclassified | unclassified | 4 | 0 |
