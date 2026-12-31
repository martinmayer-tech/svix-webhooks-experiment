# Build report - 0000065-endpoint-control

**Run speed:** fast

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 259 | 0 |
| P1 Plan | 0 | primary | 4 | 281 | 0 |
| P2 Implement | 1 | primary | 15 | 910 | 0 |
| P3 Validate and Accept | 0 | primary | 6 | 377 | 0 |
| P4 Ship | 0 | primary | 0 | 8 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- One fresh reviewer read the code change, and one fresh agent edited the docs, beside the agent's own work.
- The implementation units ran one after another, because the page and the proof call the routes.

## Self-corrections

- Two system suites ran at once on one Svix server, and a test failed. This was avoidable. The portal README now names the rule.
- The replay spec used a date that Chromium changes at second 0. The agent fixed the test.
- The docs check failed after the living docs unit closed. This was avoidable with one more check.
- The end-to-end proof passed on its first run, because it covers code that two earlier units built.

## Improvement suggestions

- P1: ask what two calls at once do to each route that reads and then writes.
- P2: run the docs check before a docs unit closes.

## Stops and rework

Stops: none. The build log holds four rework lines:

- REQ-2401: the plan missed a test that pins the contract version.
- REQ-2401: two changes at once could join one URL with the other secret.
- REQ-2401: the lock key held no partner id.
- REQ-2404: the page showed a stale secret and sent fields that did not differ.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 3 (REQ-2401) | 2 | breach |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 1. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 3 | 3 |
| docs | inline | 1 | 0 |
| unclassified | unclassified | 0 | 1 |
