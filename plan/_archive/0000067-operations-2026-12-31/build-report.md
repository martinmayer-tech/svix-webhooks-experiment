# Build report - 0000067-operations

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 215 | 0 |
| P1 Plan | 0 | primary | 0 | 5 | 0 |
| P2 Implement | 1 | primary | 18 | 1128 | 0 |
| P3 Validate and Accept | 1 | primary | 11 | 703 | 0 |
| P4 Ship | 0 | primary | 0 | 21 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000067-operations

## Parallelism

- One fresh reviewer read the change while the agent wrote the docs. One fresh agent edited the docs during the clean clone.
- The implementation units ran one after another, because each one reads the output of the last.

## Self-corrections

- The first age alarm would have stayed silent while Svix refused events. The review found it. This was avoidable.
- The agent edited `core-api` before the design listed it. The design now holds the path and the reason.
- One syntax check of the AWS CLI ignored its local endpoint. It contacted an AWS address 4 times with made-up keys, and TLS stopped each call.
- The agent wrote the redrive test after the code of its fake queue. A later run with swapped queues showed that the test can fail.
- A clean clone run started before the last commit, so the agent stopped it and ran it again.

## Improvement suggestions

- P1: for each alarm, write down which fault starts it, and check the metric against the retry rules.
- P2: give every AWS CLI check an explicit `--endpoint-url`, and run it with no route out.

## Stops and rework

Stops: none. The build log holds one rework line: the review found ten points in the alarms, the guide, and the proof.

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
