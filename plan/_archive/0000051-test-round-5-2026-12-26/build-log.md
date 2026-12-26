---
title: "Build Log - 0000051-test-round-5"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000051-test-round-5

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000051-test-round-5` |
| Pipeline start | `2026-12-26T19:10:31Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-26T19:10:31Z` |
| End | `2026-12-26T19:23:20Z` |
| Wall clock | `12` |
| Wall clock (s) | `769` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Baseline: 896 unit and 81 system tests passed in a clean clone, exit 0 (2026-12-26T19:13:24Z)
- Backlog: 0000055 serves this round in full. The other hardening entries do not fit the budget (2026-12-26T19:22:22Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside fourteen archives (2026-12-26T19:22:22Z)
- P0 exchange (problem): Q: which bugs does round 5 fix? / A: all 12 probe bugs, and both waits in backlog 0000055 [source: ADR-0016, discovery] (2026-12-26T19:22:22Z)
- P0 exchange (size): Q: do the fixes fit the 8-point budget? / A: yes, at about 8 points. No further backlog entry fits [source: product.yml releaseSize medium] (2026-12-26T19:22:22Z)
- P0 exchange (lost replies): Q: how does the portal clear a create whose reply never came? / A: it finds the leftover by a unique value and deletes it [source: ADR-0036] (2026-12-26T19:22:22Z)
- P0 exchange (settings): Q: which values stop a start? / A: any value the service can never use, with an error that names only the variable [source: interface contracts] (2026-12-26T19:22:22Z)
- P0 exchange (site wait): Q: how long may a page fetch take? / A: 10 s, and then the fixed error text shows [source: backlog 0000055] (2026-12-26T19:22:22Z)
- P0 exchange (stop time): Q: how long may a stop take? / A: 2 s with an idle keep-alive client. A request in flight still gets its reply [source: backlog 0000055] (2026-12-26T19:22:22Z)
- P0 exchange (order): Q: does delivery keep event order? / A: no. The docs state it, and no requirement sets an order [source: ADR-0035] (2026-12-26T19:22:22Z)
- Scope Lock (happy path): every valid request gets the same reply as before, and each event still reaches each partner [source: agent] (2026-12-26T19:22:22Z)
- Scope Lock (first-run path): valid settings start each service as today. An unusable value stops the start with one line [source: agent] (2026-12-26T19:22:22Z)
- Scope Lock (error path): a hung SQS call or a lost Svix reply leaves no stuck process and no hidden leftover [source: agent] (2026-12-26T19:22:22Z)
- Scope Lock (cross-session continuity): every service keeps its state in memory, as before. No stored data changes shape [source: agent] (2026-12-26T19:22:22Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-26T19:22:22Z)
- Version: 0.14.0, a minor bump from 0.13.0. Seven components move to 0.14.0 (2026-12-26T19:22:22Z)
- Design confirmed: agent (2026-12-26T19:23:20Z)
- Complete: P0 (2026-12-26T19:23:20Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-26T19:23:20Z` |
| End | `2026-12-26T19:36:35Z` |
| Wall clock | `13` |
| Wall clock (s) | `795` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Decision: no contract changes, so P1 writes no openapi-spec.yaml. Each fix returns a status the contract already lists. (2026-12-26T19:35:50Z)
- Deviation: each SQS call gets its own abort signal, because the client option bounds one try and misses a stalled body (ADR-0041). (2026-12-26T19:35:50Z)
- Deviation: the stop rule also closes silent sockets, which block a stop for good today, and closes every socket after 8 s (ADR-0041). (2026-12-26T19:35:50Z)
- Deviation: new Svix applications and endpoints hold a random uid, and the portal undo makes 4 tries over 15 s (ADR-0042). (2026-12-26T19:35:50Z)
- Deviation: REQ-1504 also checks SVIX_AUTH_TOKEN and the receiver webhook token, key, password, and user name (ADR-0043). (2026-12-26T19:35:50Z)
- Leftover case: Svix applies a create after the last undo try, about 15 s later. One warning points to it (ADR-0042). (2026-12-26T19:35:50Z)
- Complete: P1 (2026-12-26T19:36:35Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-26T19:36:35Z` |
| End | `2026-12-26T19:54:56Z` |
| Wall clock | `18` |
| Wall clock (s) | `1101` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `8` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- RED: U2-api-events (2026-12-26T19:37:35Z)
- GREEN: U2-api-events (2026-12-26T19:37:51Z)
- Tests run: REQ-1501: src/api-events/tests/unit/test-req-1501-strict-uuid-ids.test.ts, src/api-events/tests/unit/test-req-001-event-schemas.test.ts, src/core-api/tests/unit/test-req-002-event-emission.test.ts (2026-12-26T19:37:51Z)
- Done: U2-api-events (code, primary, high, 2026-12-26T19:37:51Z)
- RED: U6-bff (2026-12-26T19:38:45Z)
- RED: U7-site (2026-12-26T19:38:52Z)
- GREEN: U6-bff (2026-12-26T19:39:02Z)
- Tests run: REQ-1502: src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts (2026-12-26T19:39:02Z)
- Tests run: REQ-1503: src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts (2026-12-26T19:39:02Z)
- Tests run: REQ-1504: src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts (2026-12-26T19:39:02Z)
- Done: U6-bff (code, primary, high, 2026-12-26T19:39:02Z)
- RED: U5-receiver (2026-12-26T19:39:10Z)
- RED: U1-core-api (2026-12-26T19:39:11Z)
- GREEN: U5-receiver (2026-12-26T19:39:43Z)
- Tests run: REQ-1502: src/partner-receiver/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts (2026-12-26T19:39:43Z)
- Tests run: REQ-1503: src/partner-receiver/tests/unit/test-req-1503-same-errors-everywhere.test.ts (2026-12-26T19:39:43Z)
- Tests run: REQ-1504: src/partner-receiver/tests/unit/test-req-1504-settings-that-can-work.test.ts (2026-12-26T19:39:43Z)
- Deviation: the receiver accepts inner spaces in RECEIVER_API_KEY, and refuses only a colon in the Basic user name (REQ-1504). (2026-12-26T19:39:43Z)
- Done: U5-receiver (code, primary, high, 2026-12-26T19:39:43Z)
- GREEN: U7-site (2026-12-26T19:40:10Z)
- Tests run: REQ-1502: src/partner-site/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts (2026-12-26T19:40:10Z)
- Tests run: REQ-1504: src/partner-site/tests/unit/test-req-1504-settings-that-can-work.test.ts (2026-12-26T19:40:10Z)
- Tests run: REQ-1507: src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts (2026-12-26T19:40:10Z)
- Done: U7-site (code, primary, high, 2026-12-26T19:40:10Z)
- RED: U4-portal (2026-12-26T19:40:19Z)
- GREEN: U1-core-api (2026-12-26T19:40:36Z)
- Tests run: REQ-1501: src/core-api/tests/unit/test-req-1501-strict-uuid-ids.test.ts (2026-12-26T19:40:36Z)
- Tests run: REQ-1502: src/core-api/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts (2026-12-26T19:40:36Z)
- Tests run: REQ-1503: src/core-api/tests/unit/test-req-1503-same-errors-everywhere.test.ts (2026-12-26T19:40:36Z)
- Tests run: REQ-1504: src/core-api/tests/unit/test-req-1504-settings-that-can-work.test.ts (2026-12-26T19:40:36Z)
- Done: U1-core-api (code, primary, high, 2026-12-26T19:40:36Z)
- GREEN: U4-portal (2026-12-26T19:40:45Z)
- Tests run: REQ-1502: src/partner-portal/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts (2026-12-26T19:40:45Z)
- GREEN: U4-portal (2026-12-26T19:40:58Z)
- Tests run: REQ-1503: src/partner-portal/tests/unit/test-req-1503-same-errors-everywhere.test.ts (2026-12-26T19:40:58Z)
- RED: U4-portal (2026-12-26T19:41:32Z)
- GREEN: U4-portal (2026-12-26T19:41:59Z)
- Tests run: REQ-1504: src/partner-portal/tests/unit/test-req-1504-settings-that-can-work.test.ts (2026-12-26T19:41:59Z)
- RED: U4-portal (2026-12-26T19:42:00Z)
- RED: U3-dispatcher (2026-12-26T19:42:45Z)
- GREEN: U4-portal (2026-12-26T19:43:35Z)
- Tests run: REQ-1505: src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts (2026-12-26T19:43:35Z)
- RED: U4-portal (2026-12-26T19:44:01Z)
- RED: U3-dispatcher (2026-12-26T19:45:16Z)
- GREEN: U4-portal (2026-12-26T19:46:21Z)
- Tests run: REQ-1506: src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts (2026-12-26T19:46:21Z)
- GREEN: U3-dispatcher (2026-12-26T19:46:54Z)
- Tests run: REQ-1502: src/webhook-dispatcher/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/webhook-dispatcher/tests/unit/test-req-302-sqs-consumer.test.ts, src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts (2026-12-26T19:46:54Z)
- Tests run: REQ-1503: src/webhook-dispatcher/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts (2026-12-26T19:46:54Z)
- Tests run: REQ-1504: src/webhook-dispatcher/tests/unit/test-req-1504-settings-that-can-work.test.ts, src/webhook-dispatcher/tests/unit/test-req-304-dispatcher-settings-and-health.test.ts (2026-12-26T19:46:54Z)
- Decision: the dispatcher stops its consumer and its HTTP server together, so the two waits never add up (ADR-0041). (2026-12-26T19:46:54Z)
- Done: U3-dispatcher (code, primary, high, 2026-12-26T19:46:54Z)
- Done: U4-portal (code, primary, high, 2026-12-26T19:46:55Z)
- Rework: REQ-1501 (U1-core-api): the contract test helper now refuses a prefixed id in a reply (2026-12-26T19:47:43Z)
- Rework: REQ-1504 (U3-dispatcher): the SVIX_SERVER_URL error now matches the wording of the portal (2026-12-26T19:47:43Z)
- RED: U7-site (2026-12-26T19:47:58Z)
- GREEN: U7-site (2026-12-26T19:48:33Z)
- Rework: REQ-1507 (U7-site): a failed summary or detail call older than the newest list request changes nothing (2026-12-26T19:48:33Z)
- Rework: REQ-1507 (U7-site): Refresh retries a failed config load, one load at a time, and adds each listener once (2026-12-26T19:48:33Z)
- Tests run: REQ-1507: src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts (2026-12-26T19:48:33Z)
- Done: U7-site (code, primary, high, 2026-12-26T19:48:33Z)
- Decision: the ship step sets product.yml, not U8. (2026-12-26T19:52:09Z)
- Deviation: the ADRs and REQ-1504, REQ-1506, and REQ-1507 now match the receiver, portal, and site code. (2026-12-26T19:52:09Z)
- RED: U8-living-docs (docs, 2026-12-26T19:52:26Z)
- GREEN: U8-living-docs (docs, 2026-12-26T19:52:30Z)
- Done: U8-living-docs (docs, primary, medium, 2026-12-26T19:52:30Z)
- Tests run: full suite: 1263 passed, 0 failed. 1182 unit and 81 system tests in a clean clone (2026-12-26T19:54:56Z)
- Complete: P2 (2026-12-26T19:54:56Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-26T19:54:56Z` |
| End | `2026-12-26T20:14:14Z` |
| Wall clock | `19` |
| Wall clock (s) | `1158` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- RED: U4-portal (2026-12-26T20:06:51Z)
- Rework: REQ-1502 (U1-core-api, U3-dispatcher, U4-portal, U5-receiver, U6-bff, U7-site): the stop rule now tracks open replies per socket (S-002 to S-004) (2026-12-26T20:07:11Z)
- Rework: REQ-1504 (U3-dispatcher, U4-portal, U5-receiver, U6-bff, U7-site): settings that worked in 0.13.0 start again (S-005) (2026-12-26T20:08:58Z)
- GREEN: U4-portal (2026-12-26T20:09:46Z)
- Rework: REQ-1506 (U4-portal): S-001 a stop deletes or logs each create still in flight (2026-12-26T20:09:46Z)
- Rework: REQ-1506 (U4-portal): the failed-undo line after a token hash write holds partnerId (2026-12-26T20:09:46Z)
- Rework: REQ-1502 (U1-core-api, U3-dispatcher, U4-portal, U5-receiver, U6-bff, U7-site): the stop rule adds one listener per socket, not per request (2026-12-26T20:11:41Z)
- Security review: low risk. No critical, high, or medium finding. P3 fixed S-001 to S-005, and backlog 0000056 holds S-006 (2026-12-26T20:14:14Z)
- Verification: every criterion of REQ-1501 to REQ-1507 verified. See verification-report.md (2026-12-26T20:14:14Z)
- Tests run: full suite: 1314 passed, 0 failed. 1233 unit and 81 system tests in a clean clone (2026-12-26T20:14:14Z)
- Complete: P3 (2026-12-26T20:14:14Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-26T20:14:14Z` |
| End | `2026-12-26T20:19:11Z` |
| Wall clock | `4` |
| Wall clock (s) | `297` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1. One P3 rework on 3 requirements for 5 security findings (2026-12-26T20:14:14Z)
- Complete: P4 (2026-12-26T20:14:14Z)

- P4 closed: 2026-12-26T20:19:11Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `68` |
| Total wall clock (s) | `4120` |
| Total agents spawned | `15` |
| Total MCP calls | `0` |
| Phases using parallelism | `3` |
| Primary tier agent calls | `15` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 29s (run 52002602397, 2026-12-26T20:19:19Z)
- Merged: PR #17 (2026-12-26T20:19:11Z)
