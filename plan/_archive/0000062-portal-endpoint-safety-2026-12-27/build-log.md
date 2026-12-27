---
title: "Build Log - 0000062-portal-endpoint-safety"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000062-portal-endpoint-safety

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000062-portal-endpoint-safety` |
| Pipeline start | `2026-12-27T23:15:02Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-27T23:15:02Z` |
| End | `2026-12-27T23:16:55Z` |
| Wall clock | `1` |
| Wall clock (s) | `113` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Backlog: 0000040 and 0000053 pulled in whole, 0000056 in part. Every other entry needs a pack change (2026-12-27T23:16:55Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-27T23:16:55Z)
- P0 exchange (problem): Q: what gap does row 21 close? / A: a name can point inside, a fault can void a token, and a disabled endpoint looks healthy [source: roadmap row 21, 0000053, 0000056] (2026-12-27T23:16:55Z)
- P0 exchange (DNS doubt): Q: what happens on a DNS fault? / A: the portal refuses the URL, because a partner can cause the fault [source: agent, good practice] (2026-12-27T23:16:55Z)
- P0 exchange (NFR): Q: what targets? / A: 3 s for a lookup and 500 open undos [source: agent] (2026-12-27T23:16:55Z)
- Scope Lock (happy path): a partner registers a public name and sees it in the list [source: agent] (2026-12-27T23:16:55Z)
- Scope Lock (first-run path): a local run sets both switches and registers a loopback receiver [source: agent] (2026-12-27T23:16:55Z)
- Scope Lock (error path): a name that points to a private address gets 400 [source: agent] (2026-12-27T23:16:55Z)
- Scope Lock (cross-session continuity): the old token works after a lost reissue and a restart [source: agent] (2026-12-27T23:16:55Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-27T23:16:55Z)
- Version: 0.20.0, a minor bump from 0.19.0 (2026-12-27T23:16:55Z)
- Design confirmed: agent (2026-12-27T23:16:55Z)
- Complete: P0 (2026-12-27T23:16:55Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-27T23:16:55Z` |
| End | `2026-12-27T23:17:44Z` |
| Wall clock | `0` |
| Wall clock (s) | `49` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-27T23:19:04Z). Corrected from 23:17:44Z: the prose hook refused the plan commit, so the plan landed in the first U1 commit, `2ce2685`

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-27T23:17:44Z` |
| End | `2026-12-27T23:33:15Z` |
| Wall clock | `15` |
| Wall clock (s) | `931` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-public-hosts (2026-12-27T23:17:45Z)
- GREEN: U1-public-hosts (2026-12-27T23:19:04Z)
- Done: U1-public-hosts (code, inline, none, 2026-12-27T23:19:04Z)
- Tests run: REQ-2101: test-req-2101-public-hosts.test.ts, test-req-2102-clean-input.test.ts, and the portal unit suite (2026-12-27T23:19:04Z)
- RED: U2-tokens-and-views (2026-12-27T23:20:20Z)
- GREEN: U2-tokens-and-views (2026-12-27T23:21:10Z)
- Done: U2-tokens-and-views (code, inline, none, 2026-12-27T23:21:10Z)
- Tests run: REQ-2103: test-req-2103 to test-req-2106, and the portal unit suite (2026-12-27T23:21:10Z)
- RED: U3-quiet-logs (2026-12-27T23:21:34Z)
- GREEN: U3-quiet-logs (2026-12-27T23:22:17Z)
- Done: U3-quiet-logs (code, inline, none, 2026-12-27T23:22:17Z)
- Tests run: REQ-2107: test-req-2107 in three components, and their unit suites (2026-12-27T23:22:17Z)
- RED: U4-living-docs (2026-12-27T23:22:35Z)
- Rework: REQ-2103 (U2-tokens-and-views): two staged hashes could drop the token that the operator holds (2026-12-27T23:28:04Z)
- Rework: REQ-2101 (U1-public-hosts): five special ranges passed, and a query ran on after a refusal (2026-12-27T23:28:04Z)
- Rework: REQ-2107 (U3-quiet-logs): a request line still held the Host header (2026-12-27T23:28:04Z)
- GREEN: U4-living-docs (2026-12-27T23:30:00Z)
- Done: U4-living-docs (docs, inline, none, 2026-12-27T23:30:00Z)
- Tests run: REQ-2101: the unit suites of three components after the review fixes (2026-12-27T23:30:00Z)
- Tests run: full suite: 1523 passed, 0 failed (2026-12-27T23:33:15Z)
- Complete: P2 (2026-12-27T23:33:15Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-27T23:33:15Z` |
| End | `2026-12-27T23:33:15Z` |
| Wall clock | `0` |
| Wall clock (s) | `0` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P3 (2026-12-27T23:33:15Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-27T23:33:15Z` |
| End | `2026-12-27T23:38:42Z` |
| Wall clock | `5` |
| Wall clock (s) | `327` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P4 (2026-12-27T23:33:15Z)

- P4 closed: 2026-12-27T23:38:42Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `23` |
| Total wall clock (s) | `1420` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 21s (run 52188792605, 2026-12-27T23:42:26Z)
- Merged: PR #24 (2026-12-27T23:38:42Z)
