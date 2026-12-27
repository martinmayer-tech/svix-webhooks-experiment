# Build report - 0000058-bff-sign-in

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 279 | 0 |
| P1 Plan | 0 | primary | 0 | 0 | 0 |
| P2 Implement | 1 | primary | 15 | 926 | 0 |
| P3 Validate and Accept | 0 | primary | 0 | 0 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000058-bff-sign-in

## Phase notes

- P0 pulled in finding S-001 of backlog entry 0000042.
- P1 and P2 ran in the agent's own context, because the site depends on the finished BFF.
- P2 ran one subagent for the security review, beside the docs work and the clean-clone suite.
- The security review came before P2 closed, so its fixes joined the last full suite run.

## Parallelism

- The unit tests of five services ran at the same time. The security review ran beside the full suite.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

None in P3.

## Improvement suggestions

- P0: a design with a lockout should ask who can send the requests that count.
- P2: run every unit test of a component before its GREEN mark, not only the new spec.

## Stops and rework

Stops: none.

- Rework: REQ-1703 (U2-site-sign-in). A test pattern matched the page's own message.
- Rework: REQ-1701 (U1-bff-sign-in). The review finding on the lockout.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-1701) | 2 | ok |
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
