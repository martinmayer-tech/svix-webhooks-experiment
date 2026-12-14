# Build report - 0000023-partner-receiver-bff-site

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 5 | 303 | 0 |
| P1 Plan | 1 | primary | 10 | 617 | 0 |
| P2 Implement | 8 | primary | 522 | 31350 | 3 |
| P3 Validate and Accept | 2 | primary | 4 | 256 | 1 |
| P4 Ship | 0 | primary | 0 | 14 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000023-partner-receiver-bff-site

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 5 | 303 | 0 |
| P1 Plan | 1 | primary | 10 | 617 | 0 |
| P2 Implement | 8 | primary | 522 | 31350 | 3 |
| P3 Validate and Accept | 2 | primary | 4 | 256 | 1 |
| P4 Ship | 0 | primary | 0 | 14 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Phase notes

- P2 ran from 03:35 to 12:18 UTC. A usage limit stopped the U5 subagent soon after 03:57. The run resumed at 12:13, so most of the 522 minutes passed with no work.
- The U2 and U3 test-writers and implementers ran on the cheaper tier, as their `Done:` lines show. The phase rows read primary, because the phase field holds one tier.
- The session container restarted during the pause. That stopped the Docker daemon and the local Svix server.

## Parallelism

- P2 ran 3 batches. U1 ran alone. U2 and U3 ran in parallel in batch 2. U4 and U5 ran in parallel in batch 3.
- P3 ran 1 batch. The security review and the docs edit pass ran in parallel, beside the verification runs.
- P0, P1, and P4 ran in sequence with no batches.

## Self-corrections

- None in P3. Every check passed on its first run, and all 20 criteria passed when run.

## Stops and rework

- Stops: none.
- Rework: REQ-502 (U2-receiver-core), request log lines held the Host header, the client address, and the query string. The refactor review found it. Avoidable: partly. Fastify logs those fields by default.
- The first P2 full suite failed to reach Svix after the container restart. The agent restarted the daemon and both containers, and the second run passed. Avoidable: yes, by a Svix health check before the suite.

## Improvement suggestions

- P2: check the Svix health route before each full suite, and restart the containers when it fails.
- P2: dispatch fewer and shorter subagents when a usage limit is near, so that a stop loses less work.
- P3: the guide test for REQ-507 landed in P2, as the 0000022 report suggested. The guide passed on its first run.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-502) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 1 | 0 |
| content | inline | 1 | 0 |
| docs | primary | 1 | 0 |
| unclassified | unclassified | 8 | 1 |
