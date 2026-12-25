---
title: "Build Log - 0000049-test-round-3"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000049-test-round-3

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000049-test-round-3` |
| Pipeline start | `2026-12-25T02:10:34Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T02:10:34Z` |
| End | `2026-12-25T02:20:24Z` |
| Wall clock | `9` |
| Wall clock (s) | `590` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Baseline: 770 unit and 81 system tests passed in a clean clone, exit 0 (2026-12-25T02:13:31Z)
- Backlog: no entry serves this round. The hardening entries and 0000039 stay for later rounds (2026-12-25T02:19:39Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside twelve archives (2026-12-25T02:19:39Z)
- P0 exchange (problem): Q: which bugs does round 3 fix? / A: A1 to A3, B1 to B4, and C1 to C4 from the probe [source: ADR-0016, discovery] (2026-12-25T02:19:39Z)
- P0 exchange (size): Q: do eleven fixes fit the 8-point budget? / A: yes. Eleven small fixes come to about 6 points [source: product.yml releaseSize medium] (2026-12-25T02:19:39Z)
- P0 exchange (event order): Q: fix the retry order or the docs? / A: the docs. EventBridge keeps no order, and ADR-0010 retries only failed entries [source: ADR-0010, AWS docs] (2026-12-25T02:19:39Z)
- P0 exchange (event time): Q: which time does an event carry? / A: the record's own write time, so occurredAt matches updatedAt [source: api-events contract] (2026-12-25T02:19:39Z)
- P0 exchange (half-done writes): Q: what happens when a two-step Svix change fails halfway? / A: the portal undoes the first step, as the create path does [source: ADR-0018] (2026-12-25T02:19:39Z)
- P0 exchange (contracts): Q: add statuses or change replies? / A: event types gain 502. The summary maps a receiver 400 to 502, as no client input reaches it [source: agent] (2026-12-25T02:19:39Z)
- P0 exchange (settings): Q: how do bad secrets and URLs fail? / A: the settings check refuses them and names the variable, never the value [source: interface contracts] (2026-12-25T02:19:39Z)
- Scope Lock (happy path): each fixed request now gets the status its contract names, and every write still publishes its event [source: agent] (2026-12-25T02:19:39Z)
- Scope Lock (first-run path): a valid setting starts each service as today. A bad secret or URL stops the start with a named variable [source: agent] (2026-12-25T02:19:39Z)
- Scope Lock (error path): a Svix fault mid-change leaves Svix and the portal view in step [source: agent] (2026-12-25T02:19:39Z)
- Scope Lock (cross-session continuity): every service keeps its state in memory, as before. No stored data changes shape [source: agent] (2026-12-25T02:19:39Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-25T02:19:39Z)
- Version: 0.12.0, a minor bump from 0.11.0. core-api, the portal, the receiver, and the BFF move to 0.12.0 (2026-12-25T02:19:39Z)
- Design confirmed: agent (2026-12-25T02:20:24Z)
- Complete: P0 (2026-12-25T02:20:24Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T02:20:24Z` |
| End | `2026-12-25T02:32:03Z` |
| Wall clock | `11` |
| Wall clock (s) | `699` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Deviation: the design drops plan/_archive/ from Component Paths, since no unit edits an archived file (2026-12-25T02:31:09Z)
- Deviation: B2 writes the metadata first and undoes it, since the portal never holds old header values (ADR-0036) (2026-12-25T02:31:09Z)
- Deviation: B1 refuses nine names and the x-amzn- prefix, which together cover the 11 probed names (ADR-0036) (2026-12-25T02:31:09Z)
- Deviation: the A1 docs test reads the living core-api data contract, since archived plan files stay unchanged (2026-12-25T02:31:09Z)
- Complete: P1 (2026-12-25T02:32:03Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T02:32:03Z` |
| End | `2026-12-25T02:44:32Z` |
| Wall clock | `12` |
| Wall clock (s) | `749` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `5` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- RED: U4-bff-settings-and-summary (2026-12-25T02:33:01Z)
- RED: U3-receiver-input-checks (2026-12-25T02:33:38Z)
- GREEN: U4-bff-settings-and-summary (2026-12-25T02:33:48Z)
- Tests run: REQ-1304: src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts (2026-12-25T02:33:48Z)
- Done: U4-bff-settings-and-summary (code, primary, high, 2026-12-25T02:33:48Z)
- RED: U2-portal-svix-consistency (2026-12-25T02:33:52Z)
- RED: U1-core-api-event-outbox (2026-12-25T02:33:58Z)
- GREEN: U3-receiver-input-checks (2026-12-25T02:34:10Z)
- Tests run: REQ-1303: src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts (2026-12-25T02:34:10Z)
- Done: U3-receiver-input-checks (code, primary, high, 2026-12-25T02:34:11Z)
- GREEN: U2-portal-svix-consistency (2026-12-25T02:34:47Z)
- Tests run: REQ-1302: src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts and the full portal unit suite, 309 passed (2026-12-25T02:35:36Z)
- Done: U2-portal-svix-consistency (code, primary, high, 2026-12-25T02:35:36Z)
- GREEN: U1-core-api-event-outbox (2026-12-25T02:35:42Z)
- Tests run: REQ-1301: src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts, full core-api Vitest suite, nfr-201 and req-201 Playwright specs (2026-12-25T02:35:42Z)
- Done: U1-core-api-event-outbox (code, primary, high, 2026-12-25T02:35:42Z)
- RED: U5-living-docs (2026-12-25T02:36:30Z)
- GREEN: U5-living-docs (2026-12-25T02:41:36Z)
- Tests run: U5: docs-check ship and check pass (2026-12-25T02:41:36Z)
- Done: U5-living-docs (docs, primary, medium, 2026-12-25T02:41:36Z)
- Tests run: full suite: 900 passed, 0 failed. 819 unit and 81 system tests in a clean clone (2026-12-25T02:44:32Z)
- Complete: P2 (2026-12-25T02:44:32Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T02:44:32Z` |
| End | `2026-12-25T03:01:33Z` |
| Wall clock | `17` |
| Wall clock (s) | `1021` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- Docs edit pass: 29 files checked against the code. 4 claims corrected and 3 style breaks fixed in 4 commits (2026-12-25T02:48:40Z)
- RED: U1-core-api-event-outbox (2026-12-25T02:53:41Z)
- GREEN: U1-core-api-event-outbox (2026-12-25T02:54:40Z)
- Rework: REQ-1301 (U1-core-api-event-outbox): S-001 delete time now follows the last write (2026-12-25T02:54:40Z)
- Tests run: REQ-1301: src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts (2026-12-25T02:54:40Z)
- RED: U2-portal-svix-consistency (2026-12-25T02:55:17Z)
- GREEN: U2-portal-svix-consistency (2026-12-25T02:55:54Z)
- Rework: REQ-1302 (U2-portal-svix-consistency): S-006 four proxy and request-control header names now get 400 (2026-12-25T02:55:54Z)
- Tests run: REQ-1302: src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts (2026-12-25T02:55:54Z)
- RED: U3-receiver-input-checks (2026-12-25T02:56:41Z)
- GREEN: U3-receiver-input-checks (2026-12-25T02:57:18Z)
- Rework: REQ-1303 (U3-receiver-input-checks): S-007 a signing key under 24 bytes now stops the start (2026-12-25T02:57:18Z)
- Tests run: REQ-1303: src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts (2026-12-25T02:57:18Z)
- Security review: 1 medium, 6 low, and 1 informational finding. P3 fixed S-001, S-006, and S-007. Backlog 0000054 holds the rest (2026-12-25T03:01:33Z)
- Verification: 6 of 6 brief criteria verified by probe reruns (2026-12-25T03:01:33Z)
- Tests run: full suite: 915 passed, 0 failed. 834 unit and 81 system tests in a clean clone (2026-12-25T03:01:33Z)
- Complete: P3 (2026-12-25T03:01:33Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T03:01:39Z` |
| End | `2026-12-25T03:06:50Z` |
| Wall clock | `5` |
| Wall clock (s) | `311` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1. One P3 rework on 3 requirements for 3 security findings (2026-12-25T03:01:50Z)
- Complete: P4 (2026-12-25T03:01:50Z)

- P4 closed: 2026-12-25T03:06:50Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `56` |
| Total wall clock (s) | `3376` |
| Total agents spawned | `12` |
| Total MCP calls | `0` |
| Phases using parallelism | `3` |
| Primary tier agent calls | `12` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 21s (run 51713883594, 2026-12-25T03:07:10Z)
- Merged: PR #15 (2026-12-25T03:06:50Z)
