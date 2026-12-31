# Build report - 0000069-failure-drills

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 28 | 1730 | 0 |
| P1 Plan | 0 | primary | 0 | 36 | 0 |
| P2 Implement | 1 | primary | 75 | 4517 | 0 |
| P3 Validate and Accept | 1 | primary | 20 | 1248 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000069-failure-drills

## Parallelism

- One fresh agent reviewed the change while a drill measured the smaller hub task.
- One fresh agent edited the docs during the clean clone.

## Self-corrections

- The first repair could send one event up to 19 times to each partner when Svix was slow. The review found it. This was avoidable.
- The first repair could end the automatic tries of a partner that was down. The review found it in the notes of the repo itself.
- The first replay drill passed without a test of the lost retry.
- The first CI run failed. The replay drill checked 129 events in 180 seconds, which was too short on that runner. The drill now replays the last 30 events.
- The first capacity numbers came from a hub task with no processor limit. The agent measured again with the limit of the template.

## Improvement suggestions

- P1: read the quirks files of every component that a change calls, before the design.
- P2: measure capacity with the processor and memory limits of the target from the start.

## Stops and rework

Stops: none. The build log holds one rework line: 9 review points.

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
| unclassified | unclassified | 5 | 0 |
