# Build report - 0000059-tls

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 136 | 0 |
| P1 Plan | 0 | primary | 0 | 21 | 0 |
| P2 Implement | 1 | primary | 18 | 1120 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000059-tls

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 136 | 0 |
| P1 Plan | 0 | primary | 0 | 21 | 0 |
| P2 Implement | 1 | primary | 18 | 1120 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000059-tls

## Phase notes

- P0 pulled in findings S-001 of backlog entry 0000040, S-002 and S-008 of 0000042, and S-008 of 0000054.
- P1 and P2 ran in the agent's own context, because each unit depends on the last.
- P2 ran one subagent for the security review, beside the docs work and the clean-clone suite.
- The security review came before P2 closed, so its fixes joined the last full suite run.

## Parallelism

- The unit tests of six services ran at the same time. The security review ran beside the full suite.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

None in P3.

## Improvement suggestions

- P0: a design that guards one outbound call should list every outbound call of every service.
- P2: run the commands of a changed guide section as a script, because that proves the docs and the feature at once.

## Stops and rework

Stops: none.

- Rework: REQ-1803 (U2-outbound-check). The review finding on Svix redirects and AWS URLs.
- Rework: REQ-1802 (U1-tls-in-services). The review finding on an early `SIGHUP`.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-1803) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 3 | 2 |
| docs | inline | 1 | 0 |

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-1802) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 3 | 2 |
| docs | inline | 1 | 0 |
