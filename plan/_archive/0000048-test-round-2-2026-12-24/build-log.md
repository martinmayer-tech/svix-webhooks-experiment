---
title: "Build Log - 0000048-test-round-2"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000048-test-round-2

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000048-test-round-2` |
| Pipeline start | `2026-12-24T11:43:05Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-24T11:43:05Z` |
| End | `2026-12-24T11:53:07Z` |
| Wall clock | `10` |
| Wall clock (s) | `602` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: 649 unit and 81 system tests passed in a clean clone, exit 0 (2026-12-24T11:45:06Z)
- Backlog: 0000052 pulled in. Each item still reproduces and serves this round (2026-12-24T11:52:06Z)
- Backlog: 0000039 stays for a later round, because it needs a measurement run. The hardening entries stay for later rounds (2026-12-24T11:52:06Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside eleven archives (2026-12-24T11:52:06Z)
- P0 exchange (problem): Q: which bugs does round 2 fix? / A: C1 to C5 from the probe, plus S-002 and S-004 [source: ADR-0016, discovery] (2026-12-24T11:52:06Z)
- P0 exchange (size): Q: do seven fixes fit the 8-point budget? / A: yes. Seven small fixes come to about 6 points [source: product.yml releaseSize medium] (2026-12-24T11:52:06Z)
- P0 exchange (numbers): Q: how does core-api refuse Infinity and hex forms? / A: limit and offset accept decimal digits only, so each other form gets 400 [source: core-api contract] (2026-12-24T11:52:06Z)
- P0 exchange (lengths): Q: what does a portal length limit count? / A: code points, as JSON Schema maxLength counts [source: portal contract] (2026-12-24T11:52:06Z)
- P0 exchange (framework errors): Q: how do bad URLs and long path parts reply? / A: each service maps them to its own error envelope [source: 0000052, round 1 fix] (2026-12-24T11:52:06Z)
- P0 exchange (dispatcher envelope): Q: which envelope does the dispatcher use? / A: the core-api envelope, as backlog 0000043 suggests [source: 0000043, agent] (2026-12-24T11:52:06Z)
- P0 exchange (private hosts): Q: refuse private hosts in the portal? / A: yes, unless PORTAL_ALLOW_HTTP is on, so local runs keep working [source: 0000052] (2026-12-24T11:52:06Z)
- P0 exchange (oversized entry): Q: what happens to an entry over 256 KB? / A: the outbox logs it once and drops it with no retry [source: 0000052, AWS limits] (2026-12-24T11:52:06Z)
- Scope Lock (happy path): each fixed request now gets the status its contract names, and every write still publishes its event [source: agent] (2026-12-24T11:52:07Z)
- Scope Lock (first-run path): no setting changes. Each service starts as it does today [source: agent] (2026-12-24T11:52:07Z)
- Scope Lock (error path): each bad input and each bad URL gets a 4xx in the service's own envelope [source: agent] (2026-12-24T11:52:07Z)
- Scope Lock (cross-session continuity): every service keeps its state in memory, as before. No stored data changes shape [source: agent] (2026-12-24T11:52:07Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-24T11:52:07Z)
- Version: 0.11.0, a minor bump from 0.10.0. core-api, the dispatcher, the portal, the receiver, and the BFF move to 0.11.0 (2026-12-24T11:52:07Z)
- Design confirmed: agent (2026-12-24T11:53:07Z)
- Complete: P0 (2026-12-24T11:53:07Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-24T11:53:07Z` |
| End | `2026-12-24T12:05:07Z` |
| Wall clock | `12` |
| Wall clock (s) | `720` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Deviation: the receiver and BFF id read routes gain a 400 reply, so a bad URL matches the contract (ADR-0032) (2026-12-24T11:59:30Z)
- Deviation: the private host check also refuses the shared range 100.64.0.0/10 and localhost names (ADR-0033) (2026-12-24T12:04:38Z)
- Complete: P1 (2026-12-24T12:05:07Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-24T12:05:07Z` |
| End | `2026-12-24T12:20:52Z` |
| Wall clock | `15` |
| Wall clock (s) | `945` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `8` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U3-portal-input-limits (2026-12-24T12:06:18Z)
- RED: U5-receiver-framework-errors (2026-12-24T12:06:33Z)
- RED: U6-bff-framework-errors (2026-12-24T12:06:35Z)
- RED: U1-core-api-page-numbers (2026-12-24T12:06:39Z)
- RED: U7-dispatcher-framework-errors (2026-12-24T12:06:44Z)
- GREEN: U5-receiver-framework-errors (2026-12-24T12:07:18Z)
- GREEN: U3-portal-input-limits (2026-12-24T12:07:28Z)
- Tests run: REQ-1203: src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts and the full portal unit suite (2026-12-24T12:07:28Z)
- Done: U3-portal-input-limits (code, primary, high, 2026-12-24T12:07:28Z)
- GREEN: U1-core-api-page-numbers (2026-12-24T12:07:34Z)
- Tests run: REQ-1201: src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts, full core-api vitest suite, req-002 and req-1101 system specs (2026-12-24T12:07:34Z)
- Done: U1-core-api-page-numbers (code, primary, high, 2026-12-24T12:07:34Z)
- Tests run: REQ-1204 (U5): src/partner-receiver/tests/unit/test-req-1204-framework-error-envelopes.test.ts, receiver suite 129 passed (2026-12-24T12:07:45Z)
- Deviation: U5 keeps a refused router path out of the receiver request log line, which REQ-1204 requires. (2026-12-24T12:07:45Z)
- Done: U5-receiver-framework-errors (code, primary, high, 2026-12-24T12:07:49Z)
- Batch departure: U4 starts after U3 ends, before batch 1 ends. U4 shares no file or suite with the running units (2026-12-24T12:07:55Z)
- Batch departure: U2 starts after U1 ends, before batch 1 ends. U2 shares no file or suite with the running units (2026-12-24T12:07:55Z)
- GREEN: U7-dispatcher-framework-errors (2026-12-24T12:08:04Z)
- Tests run: REQ-1204 (U7): src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts, dispatcher unit suite 41 passed (2026-12-24T12:08:04Z)
- Deviation: a dispatcher router error starts no server span, since Fastify builds its logger with the default factory. (2026-12-24T12:08:04Z)
- Deviation: the dispatcher request log names the route template, not the raw path, so U8 records the log shape. (2026-12-24T12:08:04Z)
- Done: U7-dispatcher-framework-errors (code, primary, high, 2026-12-24T12:08:04Z)
- RED: U4-portal-framework-errors (2026-12-24T12:08:39Z)
- RED: U2-core-api-oversized-event (2026-12-24T12:08:46Z)
- GREEN: U6-bff-framework-errors (2026-12-24T12:08:50Z)
- Tests run: REQ-1204 (U6): src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts and the BFF unit suite, 94 passed (2026-12-24T12:08:50Z)
- Done: U6-bff-framework-errors (code, primary, high, 2026-12-24T12:08:54Z)
- GREEN: U2-core-api-oversized-event (2026-12-24T12:09:16Z)
- Tests run: REQ-1202: src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts and the full core-api suite, 88 passed (2026-12-24T12:09:16Z)
- Done: U2-core-api-oversized-event (code, primary, high, 2026-12-24T12:09:16Z)
- GREEN: U4-portal-framework-errors (2026-12-24T12:09:28Z)
- Tests run: REQ-1204 (U4): src/partner-portal/tests/unit/test-req-1204-framework-error-envelopes.test.ts and the portal suite, 243 passed (2026-12-24T12:10:07Z)
- Deviation: U4 adds nosniff to the portal not-found handler, and redacts refused paths in the request log line. (2026-12-24T12:10:07Z)
- Done: U4-portal-framework-errors (code, primary, high, 2026-12-24T12:10:08Z)
- RED: U8-living-docs (2026-12-24T12:11:16Z)
- GREEN: U8-living-docs (2026-12-24T12:16:41Z)
- Tests run: U8: docs-check ship and check pass (2026-12-24T12:16:41Z)
- Deviation: U8 leaves src/README.md unchanged, since no purpose line changed in this round (2026-12-24T12:16:41Z)
- Done: U8-living-docs (docs, primary, medium, 2026-12-24T12:16:41Z)
- Deviation: U8 also updates docs/api-index.md, outside its Writes column, because docs-check ship flagged it (2026-12-24T12:16:45Z)
- Tests run: full suite: first run 803 passed, 1 failed. REQ-305 AC-3 measured 2003 ms with 48 stale Svix apps (2026-12-24T12:20:52Z)
- Tests run: full suite: 804 passed, 0 failed after the agent cleared the stale Svix apps. REQ-305 p95 was 343 ms (2026-12-24T12:20:52Z)
- Complete: P2 (2026-12-24T12:20:52Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-24T12:20:56Z` |
| End | `2026-12-24T12:34:21Z` |
| Wall clock | `13` |
| Wall clock (s) | `805` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- Rework: REQ-1203 (U3-portal-input-limits): refuse NAT64, 6to4, Teredo, and SIIT prefixes whole, per S-001 (2026-12-24T12:26:42Z)
- Rework: REQ-1203 (U3-portal-input-limits): refuse multicast, reserved, benchmark, documentation ranges and repeated final dots, per S-004 (2026-12-24T12:27:11Z)
- Rework: REQ-1201 (U1-core-api-page-numbers): check page numbers on HEAD list requests too, per S-003 (2026-12-24T12:27:53Z)
- Rework: REQ-1204 (U5-receiver-framework-errors): set nosniff on every reply with an onSend hook, per S-006 (2026-12-24T12:29:02Z)
- Rework: REQ-1204 (U6-bff-framework-errors): set nosniff on every reply with an onSend hook, per S-006 (2026-12-24T12:29:02Z)
- Rework: REQ-1204 (U4-portal-framework-errors): set nosniff on every reply with an onSend hook, per S-006 (2026-12-24T12:29:02Z)
- Docs edit pass: a fresh subagent made 5 edits in 5 docs over 2 cycles, and prose-check exit 0 (2026-12-24T12:34:21Z)
- Security review: a subagent found no Critical or High finding. P3 fixed S-001, S-003, S-004, and S-006. Backlog 0000053 holds the rest (2026-12-24T12:34:21Z)
- Verification: every criterion verified by execution through the round 2 probe scripts (2026-12-24T12:34:21Z)
- Tests run: full suite: 851 passed, 0 failed (2026-12-24T12:34:21Z)
- Complete: P3 (2026-12-24T12:34:21Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-24T12:34:21Z` |
| End | `2026-12-24T12:39:20Z` |
| Wall clock | `4` |
| Wall clock (s) | `299` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1. One P3 rework on 3 requirements for 4 security findings (2026-12-24T12:34:34Z)
- Complete: P4 (2026-12-24T12:34:34Z)

- P4 closed: 2026-12-24T12:39:20Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `56` |
| Total wall clock (s) | `3375` |
| Total agents spawned | `13` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `13` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 17s (run 51586167591, 2026-12-24T12:39:58Z)
- Merged: PR #14 (2026-12-24T12:39:20Z)
