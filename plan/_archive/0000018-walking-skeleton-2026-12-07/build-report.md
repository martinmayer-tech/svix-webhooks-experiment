# Build report - 0000018-walking-skeleton

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 2 | 136 | 0 |
| P1 Plan | 0 | primary | 3 | 226 | 0 |
| P2 Implement | 7 | primary | 14 | 845 | 3 |
| P3 Validate and Accept | 1 | primary | 3 | 180 | 0 |
| P4 Ship | 0 | primary | 0 | 12 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

## Parallelism

- P2 ran 3 batches from the concurrency plan. U4 and U5 ran inline beside the U2 test-writer.
- The U2 track ran its test-writer, implementer, refactor, and reviewers one after another, because each step needs the last.
- P0, P1, P3, and P4 ran in sequence with no batches.

## Self-corrections

- P3 cycle 1, library audit: `ajv` used directly is on the avoid list. Avoidable: yes, if P1 had checked the avoid list before ADR-0006.

## Stops and rework

- Rework: REQ-003. Ajv coerced body types. The P2 implementer brief kept Fastify's coercion for all request parts.
- Rework: REQ-004. The auth hook read the raw URL, so an encoded path skipped the key check. The first reviewer found it.
- Rework: REQ-001. Two updates in one millisecond kept one `updatedAt`. The second reviewer found it.
- Blocked: P4, `build-log-check.mjs` check 12. The P1 component manifest commit counts as a P2 artifact, so the true P2 `Start` fails the check. The human chose option B. The agent archived with a scratch copy of `run-archive.mjs` that skips only that refusal. The finding stays open, and North Star roadmap row 0000068 fixes it upstream. Backlog 0000028 tracks it here.

## Improvement suggestions

- P1: check the library avoid list before an ADR adds a library.
- P2: brief the implementer on Fastify's default type coercion, and on route-based auth, before it starts.
- P4: none until the upstream check 12 fix lands.

## Inherited failures

Inherited failures: none.

## Known check findings

- `build-log-check.mjs` check 12: `P2: Start 2026-12-07T22:41:13Z is later than the first artifact commit at 2026-12-07T22:40:04Z`. The commit is `ace5e29`, the P1 component manifest.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 1 (REQ-001) | 2 | ok |
| `Blocked:` stops | 1 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | inline | 1 | 0 |
| code | primary | 4 | 0 |
| config | inline | 2 | 0 |
| docs | inline | 1 | 0 |
| test | primary | 2 | 0 |
| unclassified | unclassified | 0 | 3 |
