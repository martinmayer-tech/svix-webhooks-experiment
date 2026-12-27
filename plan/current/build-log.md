---
title: "Build Log - 0000057-rate-limits"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000057-rate-limits

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000057-rate-limits` |
| Pipeline start | `2026-12-27T21:05:04Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:05:04Z` |
| End | `2026-12-27T21:08:42Z` |
| Wall clock | `3` |
| Wall clock (s) | `218` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Backlog: 0000029 pulled in. 0000040 S-002 and 0000042 S-005 pulled in. Every other entry stays for a later row or a pack change (2026-12-27T21:07:23Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-27T21:07:23Z)
- P0 exchange (problem): Q: what gap does row 16 close? / A: no service limits a caller. The probe judged 3,000 wrong keys in 306 ms [source: roadmap row 16, discovery] (2026-12-27T21:07:23Z)
- P0 exchange (services): Q: which services take a limit? / A: core-api, the portal, the BFF, and the receiver. The dispatcher and the site serve no partner data [source: agent, api-design-standards] (2026-12-27T21:07:23Z)
- P0 exchange (receiver): Q: does the receiver limit deliveries? / A: no. It limits only failed auth, so no valid event meets a 429 [source: agent] (2026-12-27T21:07:23Z)
- P0 exchange (library): Q: a plugin or an own module? / A: an own module, copied per service as the stop rule is. ADR-0045 weighs both [source: ADR-0032, ADR-0041] (2026-12-27T21:07:23Z)
- P0 exchange (NFR): Q: what target? / A: 20 judged failures per address per minute, and 10,000 tracked callers per limit [source: agent] (2026-12-27T21:07:23Z)
- Scope Lock (happy path): a client under its limits sees no change [source: agent] (2026-12-27T21:07:23Z)
- Scope Lock (first-run path): a service with no limit settings starts with the defaults [source: agent] (2026-12-27T21:07:23Z)
- Scope Lock (error path): an address over the failure limit gets 429 with a wait time, even with the right key [source: agent] (2026-12-27T21:07:23Z)
- Scope Lock (cross-session continuity): a restart clears every count [source: agent] (2026-12-27T21:07:23Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-27T21:07:23Z)
- Version: 0.15.0, a minor bump from 0.14.0 (2026-12-27T21:07:23Z)
- Design confirmed: agent (2026-12-27T21:07:23Z)
- Complete: P0 (2026-12-27T21:08:42Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:08:42Z` |
| End | `2026-12-27T21:09:08Z` |
| Wall clock | `0` |
| Wall clock (s) | `26` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: 1,233 unit and 81 system tests passed in a clean clone, exit 0 (2026-12-27T21:09:08Z)
- Complete: P1 (2026-12-27T21:09:08Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:09:08Z` |
| End | `2026-12-27T21:18:49Z` |
| Wall clock | `9` |
| Wall clock (s) | `581` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-limiter (2026-12-27T21:09:09Z)
- GREEN: U1-limiter (2026-12-27T21:11:32Z)
- Done: U1-limiter (content, inline, none, 2026-12-27T21:11:32Z)
- RED: U2-core-api-limits (2026-12-27T21:11:32Z)
- RED: U3-portal-limits (2026-12-27T21:11:32Z)
- RED: U4-bff-limits (2026-12-27T21:11:32Z)
- RED: U5-receiver-limits (2026-12-27T21:11:32Z)
- GREEN: U2-core-api-limits (2026-12-27T21:12:00Z)
- Done: U2-core-api-limits (content, inline, none, 2026-12-27T21:12:00Z)
- GREEN: U3-portal-limits (2026-12-27T21:12:00Z)
- Done: U3-portal-limits (content, inline, none, 2026-12-27T21:12:00Z)
- GREEN: U4-bff-limits (2026-12-27T21:12:00Z)
- Done: U4-bff-limits (content, inline, none, 2026-12-27T21:12:00Z)
- GREEN: U5-receiver-limits (2026-12-27T21:12:00Z)
- Done: U5-receiver-limits (content, inline, none, 2026-12-27T21:12:00Z)
- RED: U6-living-docs (2026-12-27T21:14:45Z)
- Rework: REQ-1605 (U5-receiver-limits): a limit on deliveries would let one partner block another, so only the reads keep it (2026-12-27T21:14:45Z)
- Rework: REQ-1602 (U2-core-api-limits): the system specs passed 600 requests a minute and got 429, so each config raises the limit (2026-12-27T21:14:45Z)
- Deviation: server.ts reads both limits through limitSetting, so no settings.ts changes. POST /webhooks has no limit (ADR-0045) (2026-12-27T21:14:45Z)
- Tests run: REQ-1601: src/core-api/tests/unit/test-req-1601-limiter.test.ts (2026-12-27T21:14:45Z)
- Tests run: REQ-1602: src/core-api/tests/unit/test-req-1602-core-api-limits.test.ts (2026-12-27T21:14:45Z)
- Tests run: REQ-1603: src/partner-portal/tests/unit/test-req-1603-portal-limits.test.ts (2026-12-27T21:14:45Z)
- Tests run: REQ-1604: src/partner-bff/tests/unit/test-req-1604-bff-limits.test.ts (2026-12-27T21:14:46Z)
- Tests run: REQ-1605: src/partner-receiver/tests/unit/test-req-1605-receiver-limits.test.ts (2026-12-27T21:14:46Z)
- GREEN: U6-living-docs (2026-12-27T21:15:06Z)
- Done: U6-living-docs (content, inline, none, 2026-12-27T21:15:06Z)
- Rework: REQ-1604 (U4-bff-limits): the review found that a page script can't read Retry-After, so the 429 now exposes it (2026-12-27T21:17:58Z)
- Self-corrections: 1. P3 fixed review finding S-001 (2026-12-27T21:17:58Z)
- Rework: REQ-1602 (U2-core-api-limits): req-004 sends over 20 wrong keys in a minute, so the core-api test config raises the failure limit (2026-12-27T21:18:24Z)
- Tests run: full suite: 1317 passed, 25 failed. req-004 passed the failure limit, and the test config now raises it (2026-12-27T21:18:49Z)
- Complete: P2 (2026-12-27T21:18:49Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:18:49Z` |
| End | `2026-12-27T21:21:01Z` |
| Wall clock | `2` |
| Wall clock (s) | `132` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Dispatch: security review of the rate limits by one fresh subagent. It ran beside the clean-clone suite (2026-12-27T21:18:49Z)
- Tests run: full suite: 1342 passed, 0 failed (2026-12-27T21:21:01Z)
- Complete: P3 (2026-12-27T21:21:01Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:21:01Z` |
| End | `2026-12-27T21:21:01Z` |
| Wall clock | `0` |
| Wall clock (s) | `0` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P4 (2026-12-27T21:21:01Z)

---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `15` |
| Total wall clock (s) | `957` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
