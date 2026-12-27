---
title: "Acceptance Evidence - 0000060-durable-outbox"
summary: "Checks, security, and execution evidence for the outbox PR."
---
# Acceptance Evidence - 0000060-durable-outbox

## Checks

| Check | Result |
|-------|--------|
| Libraries | The run adds none |
| Lint and type check | Exit 0 |
| Unit tests | 1,340 passed, 0 failed |
| System tests | 94 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Baseline | 1,318 unit and 93 system tests passed before this run |

Self-correct cycles in P3: 0. The agent fixed the review findings in P2.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-1901 outbox file | `test-req-1901-outbox-file.test.ts` | yes |
| REQ-1902 restart | `test-req-1902-restart.test.ts` and `req-1902-crash-restart.spec.ts` | yes |
| REQ-1903 outage | `test-req-1903-outage.test.ts` | yes |

## Security

- Overall risk: low after the fixes. The review found no critical or high finding.
- S-001 to S-004 (medium, fixed): a full disk, two starts at once, a passing disk fault, and an AWS fault on each entry.
- S-007 (accepted): a bus that answers late gets repeats.

## Execution evidence

- A `SIGKILL` among open writes lost no event of an answered write.
- 69 more rounds with 15,265 answered events lost none.

## Not verified

- No check ran on macOS or against AWS.
- No check covered a power loss.
