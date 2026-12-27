---
title: "Acceptance Evidence - 0000061-dispatch-at-scale"
summary: "Checks, security, and execution evidence for the dispatch delay PR."
---
# Acceptance Evidence - 0000061-dispatch-at-scale

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1,342 passed, 0 failed |
| System tests | 95 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,340 unit and 94 system tests passed before this run |

Self-correct cycles in P3: 0.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2001 calls in flight | `test-req-2001-calls-in-flight.test.ts` | yes |
| REQ-2002 partner count | `req-2002-partner-count.spec.ts` | yes |
| REQ-2003 clean test server | A count of the applications after each suite, by hand | yes |

## Security

- Overall risk: low. The agent that wrote the change also read it. No fresh reviewer did.
- S-001 and S-002 (info, accepted): endpoints that refuse slow every partner, and Svix can take every PostgreSQL connection.

## Execution evidence

- The p95 was 87 ms at 100 partners and 5 events a second, and 575 ms at 1,000 partners and 1 event a second.
- With 20 ms of network delay, 32 calls in flight sent a burst in 2.6 s, against 7.5 s for 8.

## Not verified

- No check ran on macOS or against AWS.
- No run lasted longer than 5 s of load.
