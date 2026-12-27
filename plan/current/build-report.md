# Build report - 0000057-rate-limits

## Phase notes

- P0 wrote the new goal into the north star and split it into six rows (ADR-0044).
- P0 pulled in backlog entry 0000029 with parts of 0000040 and 0000042.
- P1 and P2 ran in the agent's own context, because the four services share one small pattern.
- P3 ran one subagent for the security review, beside the clean-clone suite.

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

- Rework: REQ-1605 (U5-receiver-limits). A limit on deliveries would let one partner block another.
- Rework: REQ-1602 (U2-core-api-limits), twice. The system specs passed the request limit, then the failure limit.
- Rework: REQ-1604 (U4-bff-limits). The review finding on `Retry-After`.

## Inherited failures

Inherited failures: none.
