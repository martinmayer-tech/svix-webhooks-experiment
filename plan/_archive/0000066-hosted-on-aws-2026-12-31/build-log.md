---
title: "Build Log - 0000066-hosted-on-aws"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000066-hosted-on-aws

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000066-hosted-on-aws` |
| Pipeline start | `2026-12-31T11:47:39Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `fast` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:47:39Z` |
| End | `2026-12-31T11:51:10Z` |
| Wall clock | `3` |
| Wall clock (s) | `211` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: started in a clean clone, output in the session scratchpad (2026-12-31T11:47:49Z)
- Commit email: the address is not a GitHub noreply address. GitHub took each push so far (2026-12-31T11:47:49Z)
- Backlog: 0000042 S-011 pulled in. The entry stays for its other findings (2026-12-31T11:50:26Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-31T11:50:26Z)
- P0 exchange (size): Q: does row 25 fit the budget? / A: no, so the AWS templates move to row 0000070 [source: releaseSize] (2026-12-31T11:50:26Z)
- P0 exchange (build): Q: how does a service run with no development tool? / A: one bundle for each, made by esbuild [source: probe] (2026-12-31T11:50:26Z)
- P0 exchange (proxy): Q: whose address counts behind a load balancer? / A: the one that the balancer adds, and only from a listed proxy [source: ADR-0045] (2026-12-31T11:50:26Z)
- P0 exchange (NFR): Q: what targets? / A: images under 250 MB, a stop within 10 s, and no shared limit [source: agent] (2026-12-31T11:50:26Z)
- Scope Lock (happy path): an operator builds and starts the images, and an API change reaches the partner site [source: agent] (2026-12-31T11:50:26Z)
- Scope Lock (first-run path): a container with no settings names the missing one and exits with 1 [source: agent] (2026-12-31T11:50:26Z)
- Scope Lock (error path): a forged X-Forwarded-For entry changes nothing [source: agent] (2026-12-31T11:50:26Z)
- Scope Lock (cross-session continuity): the next core-api container sends the events that wait in the mounted outbox [source: agent] (2026-12-31T11:50:26Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-31T11:50:26Z)
- Version: 0.24.0, a minor bump from 0.23.0 (2026-12-31T11:50:26Z)
- Run speed: fast (2026-12-31T11:50:26Z)
- Design confirmed: agent (2026-12-31T11:50:26Z)
- Complete: P0 (2026-12-31T11:51:10Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:51:10Z` |
| End | `2026-12-31T11:51:42Z` |
| Wall clock | `0` |
| Wall clock (s) | `32` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: 1562 unit and 124 system tests passed, exit 0 (2026-12-31T11:51:33Z)
- Complete: P1 (2026-12-31T11:51:42Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:51:42Z` |
| End | `2026-12-31T12:07:28Z` |
| Wall clock | `15` |
| Wall clock (s) | `946` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-trusted-proxy (2026-12-31T11:51:42Z)
- GREEN: U1-trusted-proxy (2026-12-31T11:53:26Z)
- Tests run: REQ-2503: four unit suites, 1262 tests (2026-12-31T11:53:26Z)
- Done: U1-trusted-proxy (code, inline, none) (2026-12-31T11:53:26Z)
- RED: U2-build-and-images (2026-12-31T11:53:26Z)
- GREEN: U2-build-and-images (2026-12-31T11:56:20Z)
- Tests run: REQ-2501, REQ-2502, REQ-2503: 13 unit and 15 system tests (2026-12-31T11:56:20Z)
- Done: U2-build-and-images (code, inline, none) (2026-12-31T11:56:20Z)
- RED: U3-whole-system (2026-12-31T11:56:20Z)
- GREEN: U3-whole-system (2026-12-31T11:56:20Z)
- Tests run: REQ-2504: one end-to-end test (2026-12-31T11:56:20Z)
- Done: U3-whole-system (code, inline, none) (2026-12-31T11:56:20Z)
- RED: U4-living-docs (2026-12-31T11:56:20Z)
- RED: Rework (2026-12-31T11:59:19Z)
- Rework: REQ-2503 (U1-trusted-proxy): a proxy that adds the caller port made each connection a new caller. (2026-12-31T12:07:27Z)
- Rework: REQ-2503 (U1-trusted-proxy): an IPv4-mapped range could trust every IPv4 address, and the log took a forged host. (2026-12-31T12:07:27Z)
- Rework: REQ-2502 (U2-build-and-images): a stop during the dispatcher start had no handler, and a strict umask hid the files. (2026-12-31T12:07:27Z)
- Rework: REQ-2504 (U3-whole-system): an early test exit left containers, and each spec load left a folder. (2026-12-31T12:07:27Z)
- GREEN: Rework (2026-12-31T12:07:27Z)
- Tests run: REQ-2501 to REQ-2504: all unit suites, 15 image tests, and the REQ-2504 spec (2026-12-31T12:07:27Z)
- GREEN: U4-living-docs (2026-12-31T12:07:27Z)
- Done: U4-living-docs (code, inline, none) (2026-12-31T12:07:27Z)
- Complete: P2 (2026-12-31T12:07:28Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-31T12:07:28Z` |
| End | `2026-12-31T12:11:08Z` |
| Wall clock | `3` |
| Wall clock (s) | `220` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P3 (2026-12-31T12:11:08Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-31T12:11:08Z` |
| End | `2026-12-31T12:17:19Z` |
| Wall clock | `6` |
| Wall clock (s) | `371` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 3 (2026-12-31T12:11:18Z)
- Complete: P4 (2026-12-31T12:11:18Z)

- P4 closed: 2026-12-31T12:17:19Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `29` |
| Total wall clock (s) | `1780` |
| Total agents spawned | `2` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `2` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `3` |
| Phases skipped | `none` |
- CI duration: 41s (run 52962345341, 2026-12-31T12:17:26Z)
- Merged: PR #29 (2026-12-31T12:17:19Z)
