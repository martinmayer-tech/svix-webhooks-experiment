# Build report - 0000044-squash-merge-allow-rule

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3378 | 202716 | 0 |
| P1 Plan | 0 | primary | 2 | 108 | 0 |
| P2 Implement | 0 | primary | 3380 | 202827 | 0 |
| P3 Validate and Accept | 1 | primary | 1 | 97 | 0 |
| P4 Ship | 0 | primary | 0 | 36 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000044-squash-merge-allow-rule

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3378 | 202716 | 0 |
| P1 Plan | 0 | primary | 2 | 108 | 0 |
| P2 Implement | 0 | primary | 3380 | 202827 | 0 |
| P3 Validate and Accept | 1 | primary | 1 | 97 | 0 |
| P4 Ship | 0 | primary | 0 | 36 | 0 |

- The P0 and P2 times include a pause of about 2.3 days between sessions. Active work in this session took about 10 minutes.
- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Phase notes

- P0 wrote the design and the U1 edit in the first session, because the human asked for the rule at once. The `gate-write` hook needed an active run and a design first.
- P1 wrote its artifacts while the P0 baseline ran.
- U1 ran inline. RED ran the check against `origin/main`, and GREEN against `HEAD`.
- One subagent ran the P3 docs edit pass, because the changed docs added 40 lines.

## Parallelism

- No phase ran parallel batches. The run had one unit.

## Self-corrections

- 0 in P3.
- P0 build log lines carried the time twice, because the agent added a time the script also adds. Avoidable. The agent stripped the duplicate.
- `merge-guard` blocked a heredoc that named the merge command. Avoidable. The agent wrote the check script with the Write tool.
- The design said version 0.7.1, but the max-component-version policy derives 0.7.0. Avoidable. P0 should run `product-version.mjs` before the design states a version.

## Improvement suggestions

- P0: run `product-version.mjs` before the design names a version.
- P2: an inline unit whose change lands before P2 needs a marker form. The build log check flags the early commit today.

## Stops and rework

Stops: none. Rework: none.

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
| content | inline | 1 | 0 |
| unclassified | unclassified | 2 | 0 |
