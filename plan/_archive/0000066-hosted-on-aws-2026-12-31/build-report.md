# Build report - 0000066-hosted-on-aws

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 211 | 0 |
| P1 Plan | 0 | primary | 0 | 32 | 0 |
| P2 Implement | 1 | primary | 15 | 946 | 0 |
| P3 Validate and Accept | 1 | primary | 3 | 220 | 0 |
| P4 Ship | 0 | primary | 0 | 10 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000066-hosted-on-aws

**Run speed:** fast

## Parallelism

- One fresh reviewer read the code change while the agent wrote the docs. One fresh agent edited the docs during the clean clone.
- The implementation units ran one after another, because the images hold the changed services.

## Self-corrections

- The strict umask of the image build leaked into the test process, so the test certificate became unreadable. This was avoidable. The set-up now restores the umask.
- A probe used the wrong name for the publisher setting three times. This was avoidable with one read of the settings file.
- The architecture overview passed its word limit three times.

## Improvement suggestions

- P1: for a service that runs as process 1, ask what a signal does before the handlers exist.
- P2: send a proxy header in each form that a balancer can write, port included.

## Stops and rework

Stops: none. The build log holds four rework lines:

- REQ-2503: a caller port made each connection a new caller.
- REQ-2503: an IPv4-mapped range trusted every IPv4 address, and the log took a forged host.
- REQ-2502: the dispatcher ignored a stop during its start, and a strict umask hid the files.
- REQ-2504: an early test exit left containers and folders.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-2503) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| unclassified | unclassified | 4 | 4 |
