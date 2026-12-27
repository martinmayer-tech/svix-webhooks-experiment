# Build report - 0000057-rate-limits

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 3 | 218 | 0 |
| P1 Plan | 0 | primary | 0 | 26 | 0 |
| P2 Implement | 0 | primary | 9 | 581 | 0 |
| P3 Validate and Accept | 1 | primary | 2 | 132 | 0 |
| P4 Ship | 0 | primary | 0 | 0 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build report - 0000057-rate-limits

## Phase notes

- P0 wrote the new goal into the north star and split it into six rows (ADR-0044).
- P0 pulled in backlog entry 0000029 with parts of 0000040 and 0000042.
- P1 and P2 ran in the agent's own context, because the four services share one small pattern.
- P3 ran one subagent for the security review, beside the clean-clone suite.
- The build log check refused five units marked at one time. The agent had built the four services in one cycle, so it merged their markers into one unit and kept each time.

## Parallelism

- The unit tests of the four services ran at the same time. The security review ran beside the full suite.
- P0, P1, and P4 ran no parallel batch.

## Self-corrections

- REQ-1604 (P3): a page script could not read `Retry-After`. Avoidable. The design named the CORS headers but not the expose header.

## Improvement suggestions

- P0: a design that blocks by address should ask who else sends from that address.
- P2: raise every limit in the test configs in the unit that adds the limit.

## Stops and rework

Stops: none.

- Rework: REQ-1605 (U2-service-limits). A limit on deliveries would let one partner block another.
- Rework: REQ-1602 (U2-service-limits), twice. The system specs passed the request limit, then the failure limit.
- Rework: REQ-1604 (U2-service-limits). The review finding on `Retry-After`.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-1602) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| content | inline | 3 | 4 |
