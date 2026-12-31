# Build report - 0000070-aws-infrastructure

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 6 | 368 | 0 |
| P1 Plan | 0 | primary | 1 | 69 | 0 |
| P2 Implement | 1 | primary | 40 | 2417 | 0 |
| P3 Validate and Accept | 1 | primary | 4 | 256 | 0 |
| P4 Ship | 0 | primary | 0 | 47 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000070-aws-infrastructure

## Parallelism

- One fresh reviewer read the templates while the agent wrote the docs. One fresh agent edited the docs during the clean clone.
- The implementation units ran one after another, because each one reads the output of the last.

## Self-corrections

- A stand-in read its certificate from the wrong folder. This was avoidable.
- The balancer stand-in waited for an absent task. A real balancer answers 503 at once, and now it does too.
- The test containers left volumes behind, because the images now declare one.
- The agent misread a Svix log line as constant noise. It appears only while Svix sends.

## Improvement suggestions

- P1: for a hosted feature, ask what a new AWS account on the free plan refuses.
- P2: run the commands of a guide in a test from the start. The test found the fault that a later edit made.

## Stops and rework

Stops: none. The build log holds one rework line, for REQ-2602 and REQ-2604: the review found seven points in the templates and the guide.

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
