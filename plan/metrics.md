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

## Trend after 0000021

- Tests: unit tests rose from 54 to 87, and system tests from 38 to 41. The 3 new system tests run against a real Svix server.
- Latency: create p95 stays near 2.5 ms. The new dispatch delay p95 was 939 ms over 50 events, under its 2 s target.
- CI: `post-squash.mjs` recorded 19 s for the close run, down from 42 s. The PR's `build-and-test` job now also starts PostgreSQL and Svix.
- Process: 0 stops, against 1 in 0000020. Self-corrections fell from 3 to 1.
- Rework: REQ-302 took 3 rework lines and breached the governance threshold of 2. Two came from one wrong test, and one from a reviewer's find.
- Agents: the P2 TDD agents ran on the cheaper tier for the first time. Their one wrong test cost one rework.
- Open backlog: 11 entries, unchanged.

## Improvement candidates

The agent ranks these after roadmap row 8, or earlier when a row touches the same code. Each states the metric it should move.

| Backlog | Gap | Metric it moves |
|---------|-----|-----------------|
| 0000029 | No rate limit on `core-api` | Open medium+ findings |
| 0000037 | In-memory outbox loses events on a crash | Open medium+ findings |
| 0000031 | Uppercase UUIDs find no record | Open backlog |
| 0000032 | No maximum on `Money.amount` | Open backlog |
| 0000033 | An empty JSON body returns 400 | Self-corrections (two probes hit it) |
| 0000038 | The P2 start check counts pack commits | `Blocked:` stops |
