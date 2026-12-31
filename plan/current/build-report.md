# Build report - 0000068-partner-kit

## Parallelism

- One fresh agent followed the page as a partner while another one reviewed the code. The agent wrote the docs in that time.
- One fresh agent edited the docs during the clean clone.

## Self-corrections

- The Java and PHP samples had one serious fault each. The review found them by running hostile requests. This was avoidable.
- The first repeat test sent its deliveries one after the other, so it missed the race in two samples.
- The agent wrote the samples and the page before their tests ran. Broken checks then showed that the tests can fail.
- The agent closed P1 before the plan set had a commit. The build log holds a correction.
- The agent put a row into a table of the Mac guide that a test limits to the north-star items.

## Improvement suggestions

- P2: for code that others copy, test stalled, chunked, and simultaneous requests from the start.
- P2: run PHP with `-n` in tests, because the settings of the host can hide a fault.

## Stops and rework

Stops: none. The build log holds one rework line: 9 review points and 6 trial points.

## Inherited failures

Inherited failures: none.
