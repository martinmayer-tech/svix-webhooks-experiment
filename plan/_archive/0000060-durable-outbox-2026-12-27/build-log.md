---
title: "Build Log - 0000060-durable-outbox"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000060-durable-outbox

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000060-durable-outbox` |
| Pipeline start | `2026-12-27T22:20:49Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:20:49Z` |
| End | `2026-12-27T22:22:46Z` |
| Wall clock | `1` |
| Wall clock (s) | `117` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Backlog: 0000037 pulled in whole. Every other entry stays for a later row or a pack change (2026-12-27T22:22:45Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-27T22:22:45Z)
- P0 exchange (problem): Q: what gap does row 19 close? / A: a crash, a stop, or a short bus outage loses waiting events [source: roadmap row 19, 0000037] (2026-12-27T22:22:45Z)
- P0 exchange (store): Q: which store? / A: a JSON Lines file. ADR-0048 weighs it against SQLite [source: agent, plan/north-star.md] (2026-12-27T22:22:45Z)
- P0 exchange (outage): Q: may an outage drop events once a file keeps them? / A: no. A failed call uses up no try [source: agent, ADR-0010] (2026-12-27T22:22:45Z)
- P0 exchange (NFR): Q: what targets? / A: create p95 under 100 ms, and no loss on SIGKILL [source: discovery probe] (2026-12-27T22:22:46Z)
- Scope Lock (happy path): a stop leaves events, and the next start sends them first [source: agent] (2026-12-27T22:22:46Z)
- Scope Lock (first-run path): no file exists, so core-api makes one [source: agent] (2026-12-27T22:22:46Z)
- Scope Lock (error path): a full disk fails no request, and the event stays in memory [source: agent] (2026-12-27T22:22:46Z)
- Scope Lock (cross-session continuity): the file carries events and trace headers to the next process [source: agent] (2026-12-27T22:22:46Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-27T22:22:46Z)
- Version: 0.18.0, a minor bump from 0.17.0 (2026-12-27T22:22:46Z)
- Design confirmed: agent (2026-12-27T22:22:46Z)
- Complete: P0 (2026-12-27T22:22:46Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:22:46Z` |
| End | `2026-12-27T22:23:07Z` |
| Wall clock | `0` |
| Wall clock (s) | `21` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-27T22:23:07Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:23:07Z` |
| End | `2026-12-27T22:45:22Z` |
| Wall clock | `22` |
| Wall clock (s) | `1335` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-outbox-file (2026-12-27T22:23:07Z)
- GREEN: U1-outbox-file (2026-12-27T22:27:36Z)
- Done: U1-outbox-file (code, inline, none, 2026-12-27T22:27:36Z)
- Tests run: REQ-1901, REQ-1902, REQ-1903: test-req-1901-outbox-file.test.ts, test-req-1902-restart.test.ts, and test-req-1903-outage.test.ts (2026-12-27T22:27:36Z)
- Baseline: 1,318 unit and 93 system tests passed in a clean clone, exit 0 (2026-12-27T22:27:36Z)
- RED: U2-crash-flow (2026-12-27T22:27:36Z)
- GREEN: U2-crash-flow (2026-12-27T22:28:23Z)
- Done: U2-crash-flow (code, inline, none, 2026-12-27T22:28:23Z)
- Tests run: REQ-1902: src/core-api/tests/system/req-1902-crash-restart.spec.ts, and the system suites of core-api, webhook-dispatcher, tracing, and end-to-end (2026-12-27T22:28:23Z)
- RED: U3-living-docs (2026-12-27T22:28:42Z)
- GREEN: U3-living-docs (2026-12-27T22:29:36Z)
- Done: U3-living-docs (docs, inline, none, 2026-12-27T22:29:36Z)
- Tests run: REQ-1901: docs/mac-run-guide.md through the guide tests, and docs-check.mjs ship (2026-12-27T22:29:37Z)
- Rework: REQ-1901, REQ-1902, REQ-1903 (U1-outbox-file): the security review found S-001 to S-011 (2026-12-27T22:42:05Z)
- Tests run: full suite: 1434 passed, 0 failed (2026-12-27T22:45:22Z)
- Complete: P2 (2026-12-27T22:45:22Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:45:22Z` |
| End | `2026-12-27T22:45:22Z` |
| Wall clock | `0` |
| Wall clock (s) | `0` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P3 (2026-12-27T22:45:22Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:45:22Z` |
| End | `2026-12-27T22:55:04Z` |
| Wall clock | `9` |
| Wall clock (s) | `582` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P4 (2026-12-27T22:45:22Z)

- P4 closed: 2026-12-27T22:55:04Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `34` |
| Total wall clock (s) | `2055` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `0` |
| Phases skipped | `none` |
- CI duration: 26s (run 52183784983, 2026-12-27T22:55:12Z)
- Merged: PR #22 (2026-12-27T22:55:04Z)
