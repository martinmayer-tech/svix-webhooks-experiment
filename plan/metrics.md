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

## Trend after 0000020

- Tests: unit tests rose from 18 to 54, and system tests from 16 to 38.
- Latency: create p95 stays near 2 to 4 ms, far under the 100 ms target.
- CI time rose from 24 s to 42 s as the suites grew.
- Process: 0000020 had 3 self-corrections and 1 stop. Two of the self-corrections came from the verification script, not the product.
- Open backlog: 11 entries. 6 of them are quality gaps that no roadmap row covers.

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
