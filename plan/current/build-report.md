## Parallelism

- The security review ran beside the docs work. The baseline suite ran beside the first tests.
- Units U1 to U3 ran one after another, because each one depends on the last.
- P0, P1, P3, and P4 ran no parallel batch.

## Self-corrections

None in P3.

## Improvement suggestions

- P0: a design for a file should state what a start does when the disk is full.
- P2: a test of a retry loop needs a call limit. One test ran for ever on the old code.

## Stops and rework

Stops: none.

- Rework: REQ-1901, REQ-1902, REQ-1903 (U1-outbox-file). The security review found faults at start, in the guard, and in the retry rule.

## Inherited failures

Inherited failures: none.
