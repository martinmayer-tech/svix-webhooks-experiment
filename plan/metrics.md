---
title: "Metrics scoreboard"
summary: "One row per shipped feature, so each feature is measured against the one before it."
---
# Metrics scoreboard

> The north star asks the agent to improve the solution and measure as it goes. ADR-0012 defines each metric and its source. The agent adds a row in the post-merge commit of each feature.

## Scoreboard

| Feature | PR | Unit tests | System tests | Create p95 (ms) | CI (s) | Agents | Self-corrections | Highest rework | `Blocked:` stops | Open medium+ findings | Open backlog |
|---------|----|-----------|--------------|-----------------|--------|--------|------------------|----------------|------------------|-----------------------|--------------|
| 0000018-walking-skeleton | #3 | 18 | 16 | 3.85 (product) | 24 | 8 | 1 | 1 | 1 | 1 | not recorded |
| 0000019-core-api-catalogue-and-orders | #4 | 41 | 35 | 2.25 (order) | 32 | 6 | 1 | 0 | 0 | 1 | not recorded |
| 0000020-eventbridge-api-events | #5 | 54 | 38 | 2.50 (order, publisher on) | 42 | 10 | 3 | 1 | 1 | 1 | 11 |
| 0000021-svix-webhook-dispatch | #6 | 87 | 41 | 2.51 (order, publisher on) | 19 | 7 | 1 | 3 | 0 | 0 | 11 |
| 0000022-partner-portal | #7 | 258 | 47 | not recorded | 16 | 8 | 2 | 3 | 0 | 3 | 13 |
| 0000023-partner-receiver-bff-site | #8 | 441 | 52 | not recorded | 18 | 11 | 0 | 1 | 0 | 2 | 13 |
| 0000041-partner-site | #9 | 493 | 66 | not recorded | 17 | 6 | 0 | 0 | 0 | 0 | 14 |
| 0000044-squash-merge-allow-rule | #10 | 493 | 66 | not recorded | 27 | 1 | 0 | 0 | 0 | 0 | 14 |
| 0000024-adot-cloudwatch-tracing | #11 | 572 | 69 | not recorded | 21 | 7 | 3 | 1 | 0 | 1 | 14 |
| 0000025-end-to-end-proof | #12 | 582 | 78 | not recorded | 20 | 7 | 1 | 1 | 0 | 0 | 13 |
| 0000047-test-round-1 | #13 | 649 | 81 | not recorded | 27 | 12 | 2 | 3 | 0 | 0 | 11 |
| 0000048-test-round-2 | #14 | 770 | 81 | not recorded | 17 | 13 | 1 | 3 | 0 | 1 | 11 |
| 0000049-test-round-3 | #15 | 834 | 81 | not recorded | 21 | 12 | 1 | 1 | 0 | 0 | 12 |
| 0000050-test-round-4 | #16 | 896 | 81 | not recorded | 27 | 14 | 1 | 2 | 0 | 0 | 13 |
| 0000051-test-round-5 | #17 | 1233 | 81 | not recorded | 29 | 15 | 1 | 2 | 0 | 0 | 13 |
| 0000057-rate-limits | #19 | 1260 | 82 | not recorded | 32 | 1 | 1 | 2 | 0 | 0 | 12 |
| 0000058-bff-sign-in | #20 | 1287 | 91 | not recorded | 24 | 1 | 0 | 1 | 0 | 0 | 12 |
| 0000059-tls | #21 | 1318 | 93 | not recorded | 25 | 1 | 0 | 1 | 0 | 0 | 12 |
| 0000060-durable-outbox | #22 | 1340 | 94 | 3.0 | 26 | 1 | 0 | 1 | 0 | 0 | 11 |
| 0000061-dispatch-at-scale | #23 | 1342 | 95 | not recorded | 20 | 0 | 0 | 0 | 0 | 0 | 10 |
| 0000062-portal-endpoint-safety | #24 | 1426 | 97 | not recorded | 21 | 1 | 1 | 1 | 0 | 0 | 8 |
| 0000063-partner-data-isolation | #26 | 1476 | 99 | 2.17 | 250 | 1 | 1 | 1 | 0 | 1 | 8 |
| 0000064-delivery-log-and-replay | #27 | 1523 | 108 | not recorded | 40 | 1 | 2 | 2 | 0 | 0 | 7 |

The CI column measures the workflow that starts first, so its rows do not all compare. 0000063 shows the `CI` workflow, and 0000062 shows the shorter pack workflow. The `CI` workflow of 0000062 took 286 s.

## Trend after 0000021

- Tests: unit tests rose from 54 to 87, and system tests from 38 to 41. The 3 new system tests run against a real Svix server.
- Latency: create p95 stays near 2.5 ms. The new dispatch delay p95 was 939 ms over 50 events, under its 2 s target.
- CI: `post-squash.mjs` recorded 19 s for the close run, down from 42 s. The PR's `build-and-test` job now also starts PostgreSQL and Svix.
- Process: 0 stops, against 1 in 0000020. Self-corrections fell from 3 to 1.
- Rework: REQ-302 took 3 rework lines and breached the governance threshold of 2. Two came from one wrong test, and one from a reviewer's find.
- Agents: the P2 TDD agents ran on the cheaper tier for the first time. Their one wrong test cost one rework.
- Open backlog: 11 entries, unchanged.

## Trend after 0000051

The agent added the rows from PR 7 to PR 17 in one step after the last feature. ADR-0012 asks for one row after each feature, and the agent missed that step 10 times. Each figure comes from the archives, the security reports, and the backlog index at each squash.

- Tests: unit tests rose from 87 to 1,233, and system tests from 41 to 81.
- Bugs: the five test rounds found 44 new bugs: 7, 5, 11, 9, and 12.
- Latency: no archive after 0000021 records a create p95. Round 5 measured the `core-api` read p95 at 5.85 ms, against a 100 ms target.
- CI: the close run took 16 to 29 s.
- Process: no `Blocked:` stop since 0000020. Rework went over the threshold of 2 in four of the 15 features.
- Open medium findings: the last two rounds found none. Earlier ones stay open in the backlog.
- Open backlog: 13 entries.

## Trend after 0000062

- Tests: unit tests rose from 1,233 to 1,426, and system tests from 81 to 97.
- Dispatch delay: the p95 is 87 ms with 100 partners at 5 events a second. The target is 2 s.
- CI: the close run took 20 to 32 s.
- Process: no `Blocked:` stop, and no rework over the threshold of 2.
- Agents: each feature used at most one, a fresh security reviewer. 0000061 used none.
- Open backlog: 8 entries, down from 13.

## Improvement candidates

The agent ranked these after 0000021. Later runs closed all of them except 0000038. No separate improvement row ran, because ADR-0016 ends the loop after test round 5.

| Backlog | Gap | Metric it moves |
|---------|-----|-----------------|
| 0000029 | No rate limit on `core-api` | Open medium+ findings |
| 0000037 | In-memory outbox loses events on a crash | Open medium+ findings |
| 0000031 | Uppercase UUIDs find no record | Open backlog |
| 0000032 | No maximum on `Money.amount` | Open backlog |
| 0000033 | An empty JSON body returns 400 | Self-corrections (two probes hit it) |
| 0000038 | The P2 start check counts pack commits | `Blocked:` stops |
