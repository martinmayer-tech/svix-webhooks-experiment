---
title: "Build Log - 0000020-eventbridge-api-events"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000020-eventbridge-api-events

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000020-eventbridge-api-events` |
| Pipeline start | `2026-12-08T05:47:08Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-08T05:47:08Z` |
| End | `2026-12-08T05:49:04Z` |
| Wall clock | `1` |
| Wall clock (s) | `116` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Pre-flight: branch claude/ecstatic-hypatia-h904n8 starts at origin/main 7cf7153, after PR 4 merged. (2026-12-08T05:47:46Z)
- Baseline: clean-clone run passed, 41 unit and 35 system tests. Vitest and Playwright output is not TAP, so the agent writes baseline-failures.md by hand. (2026-12-08T05:47:46Z)
- Adoption mode: standard-iterative. Signal: core-api source in src/ beside two archives. (2026-12-08T05:47:46Z)
- Version: last known 0.2.0 from product.yml. Minor bump to 0.3.0. (2026-12-08T05:47:46Z)
- Repo instructions: none. Skills inbox: empty. (2026-12-08T05:47:46Z)
- Backlog 0000009: leave. Row 4 serves Svix dispatch. (2026-12-08T05:47:46Z)
- Backlog 0000011, 0000013, 0000015, 0000017: leave. Rows 5 to 8 serve them. (2026-12-08T05:47:47Z)
- Backlog 0000028, 0000030: leave. North Star owns both pack fixes. (2026-12-08T05:47:47Z)
- Backlog 0000029, 0000031, 0000032, 0000033: leave. Each is a core-api quality gap outside the event slice. (2026-12-08T05:47:47Z)
- Toolchain: @aws-sdk/client-eventbridge 3.1186.0 is the latest at registry.npmjs.org. The session has no AWS credentials and no Docker daemon. (2026-12-08T05:47:47Z)
- P0 exchange (problem): Q: who needs the events and why / A: row 4 turns each core-api change into a Svix webhook. The change must first reach Amazon EventBridge as a typed event. Source: north-star Goal table rows 3 and 6. (2026-12-08T05:48:08Z)
- P0 exchange (event types): Q: which 11 types / A: product, category, and customer each get created, updated, and deleted. Orders get created and status-changed. Source: the 0000019 design table and ADR-0007. (2026-12-08T05:48:08Z)
- P0 exchange (schemas): Q: where the schemas live / A: a new shared package, src/api-events. It holds one JSON Schema per type and the TypeScript types. core-api produces, and row 4 consumes. Source: north-star row 3, good practice for shared contracts. (2026-12-08T05:48:08Z)
- P0 exchange (envelope): Q: what each event holds / A: EventBridge Source core-api and DetailType set to the event type. Detail holds id, type, occurredAt, and data. data follows the type's own schema. (2026-12-08T05:48:08Z)
- P0 exchange (delivery): Q: how publish fails / A: the store write enqueues the event in an in-process outbox. A drainer sends batches of up to 10 with PutEvents and retries failed entries with backoff. The API response never waits on EventBridge. (2026-12-08T05:48:08Z)
- P0 exchange (config): Q: how to run without AWS / A: EVENTS_PUBLISHER takes none or eventbridge, with none as the default. eventbridge needs EVENT_BUS_NAME and AWS_REGION. EVENTBRIDGE_ENDPOINT points the SDK at a local fake in tests. (2026-12-08T05:48:08Z)
- P0 exchange (acceptance): Q: what proves the slice / A: each of the 11 writes emits one valid event, and a refused write emits none. A system test reads PutEvents calls at a local fake EventBridge. (2026-12-08T05:48:08Z)
- P0 exchange (decomposition): Q: does the slice fit the budget / A: yes, 8 of 8 points. The api-events package M 2, the publisher and outbox L 4, wiring and system tests M 2. Source: releaseSize medium. (2026-12-08T05:48:08Z)
- P0 exchange (stack): Q: which new library / A: @aws-sdk/client-eventbridge 3.1186.0, the official SDK. No IaC in this row. The Mac guide holds the AWS CLI steps for the bus. Source: north-star Limits. (2026-12-08T05:48:08Z)
- P0 exchange (scope): Q: what is out / A: Svix, the dispatcher, EventBridge rules and targets, schema registry upload, and tracing. Rows 4 and 7 add them. (2026-12-08T05:48:09Z)
- P0 exchange (nfr): Q: measurable target / A: a write still returns in under 100 ms at p95 with the publisher on. Events reach the fake bus within 2 s at p95 over 100 writes. (2026-12-08T05:48:09Z)
- P0 exchange (security): Q: credentials and data class / A: the SDK default credential chain reads AWS credentials on the Mac only. The repo holds none. Customer events carry fake names and emails, class confidential, and logs hold no event body. (2026-12-08T05:48:09Z)
- P0 exchange (risks): Q: main risks / A: a process exit loses queued events (medium, medium). The fake drifts from the real PutEvents protocol (medium, medium). The Mac check against a real bus covers the second. (2026-12-08T05:48:09Z)
- Scope Lock (happy path): a partner places an order. core-api returns 201. An order.created event then reaches the EventBridge bus, and its Detail passes its schema. [source: agent] (2026-12-08T05:48:19Z)
- Scope Lock (first-run path): with EVENTS_PUBLISHER unset, core-api starts as before and publishes nothing. With eventbridge set, an empty outbox sends nothing until the first write. [source: agent] (2026-12-08T05:48:19Z)
- Scope Lock (error path): EventBridge rejects or times out. The API response still returns, and the outbox retries the failed entries with backoff. [source: agent] (2026-12-08T05:48:19Z)
- Scope Lock (cross-session continuity): a restart loses queued events and all store data, per ADR-0004. The risk register records the event loss. [source: agent] (2026-12-08T05:48:19Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-08T05:48:19Z)
- Design confirmed: agent (2026-12-08T05:49:04Z) (2026-12-08T05:49:04Z)
- Complete: P0 (2026-12-08T05:49:04Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-08T05:49:07Z` |
| End | `2026-12-08T20:47:15Z` |
| Wall clock | `898` |
| Wall clock (s) | `53888` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Supervise: the human asked for the latest North Star. Setup --update copied pack 77ab464 in commit 1806eef, and doctor found no problems. Backlog 0000028 closes, as upstream 87526af fixes check 12. pack-tests still fails on the same 4 tests. (2026-12-08T05:50:12Z)
- Version: @aws-sdk/client-eventbridge 3.1187.0 latest at registry.npmjs.org (2026-12-08T20:47:15Z). P0 named 3.1186.0. ADR-0011 and design.md now hold 3.1187.0. (2026-12-08T20:47:15Z)
- Consistency check: clean (2026-12-08T20:47:15Z) (2026-12-08T20:47:15Z)
- Complete: P1 (2026-12-08T20:47:15Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-08T20:47:20Z` |
| End | `2026-12-08T21:08:30Z` |
| Wall clock | `21` |
| Wall clock (s) | `1270` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `9` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- In progress: U1-api-events test-writer (2026-12-08T20:47:36Z)
- RED: U1-api-events (2026-12-08T20:48:50Z)
- Done: U1-api-events test-writer (test, primary, high, 2026-12-08T20:48:50Z)
- Tests run: REQ-001: test-req-001-event-schemas.test.ts exits 1 (RED) on the missing src/index.js, commit d1006e5 (2026-12-08T20:48:50Z)
- In progress: U1-api-events implementer (2026-12-08T20:48:50Z)
- GREEN: U1-api-events (2026-12-08T20:50:43Z)
- Done: U1-api-events implementer (code, primary, high, 2026-12-08T20:50:43Z)
- Tests run: REQ-001: test-req-001-event-schemas.test.ts, 3 passed, typecheck and lint exit 0, commit b404873 (2026-12-08T20:50:43Z)
- In progress: U1-api-events refactor (2026-12-08T20:50:44Z)
- Done: U1-api-events refactor (code, primary, medium, 2026-12-08T20:51:27Z)
- Tests run: REQ-001 refactor: 3 passed, typecheck and lint exit 0. The refactor found 0 schema mismatches against openapi.yaml and changed no file (2026-12-08T20:51:27Z)
- In progress: U2-core-api-events test-writer (2026-12-08T20:51:27Z)
- RED: U2-core-api-events (2026-12-08T20:54:45Z)
- Done: U2-core-api-events test-writer (test, primary, high, 2026-12-08T20:54:45Z)
- Tests run: REQ-002 to REQ-004: 3 new unit files exit 1 (RED). REQ-002 has 0 events, and REQ-003 and REQ-004 miss their modules, commit fc45d63 (2026-12-08T20:54:45Z)
- In progress: U2-core-api-events implementer (2026-12-08T20:54:45Z)
- GREEN: U2-core-api-events (2026-12-08T20:57:57Z)
- Done: U2-core-api-events implementer (code, primary, high, 2026-12-08T20:57:57Z)
- Tests run: REQ-002 to REQ-004: 50 unit and 35 system passed. Typecheck and lint exit 0, commits f43c4fd and 74008de (2026-12-08T20:58:00Z)
- In progress: U2-core-api-events refactor (2026-12-08T20:58:00Z)
- Done: U2-core-api-events refactor (code, primary, high, 2026-12-08T21:00:16Z)
- Tests run: REQ-002 to REQ-004 refactor: 50 unit and 35 system passed, commits 230d536, 477de00, and f10d35f (2026-12-08T21:00:16Z)
- Deviation: the SDK client sets maxAttempts 1, so the drainer owns every retry. ADR-0011 now says so (2026-12-08T21:00:16Z)
- In progress: U3-system-tests (2026-12-08T21:00:16Z)
- In progress: U4-living-docs (2026-12-08T21:00:16Z)
- In progress: REQ-001 to REQ-004 improve cycle 1 (2026-12-08T21:00:16Z)
- RED: U3-system-tests (2026-12-08T21:04:31Z)
- GREEN: U3-system-tests (2026-12-08T21:04:32Z)
- Done: U3-system-tests (test, primary, high, 2026-12-08T21:04:32Z)
- Tests run: REQ-005: 38 system passed. Create p95 2.50 ms, write-to-arrival p95 3.00 ms, commit feeab6e (2026-12-08T21:04:32Z)
- In progress: REQ-001 to REQ-004 improve refactor (2026-12-08T21:04:32Z)
- Rework: REQ-003 (U2-core-api-events): close() let Node exit before the final drain, as the close timer was unref'd (2026-12-08T21:06:39Z)
- Improve: REQ-001 to REQ-004: cycle 1: one kick() drives the drainer: replaced the three-part scheduler: suite pass (2026-12-08T21:06:39Z)
- Done: REQ-001 to REQ-004 improve refactor (code, primary, high, 2026-12-08T21:06:39Z)
- Tests run: REQ-003 improve: 51 unit and 38 system passed, commits e15e5b7 and f2c7411 (2026-12-08T21:06:39Z)
- RED: U4-living-docs (docs, 2026-12-08T21:07:57Z)
- GREEN: U4-living-docs (docs, 2026-12-08T21:07:58Z)
- Done: U4-living-docs (docs, cheaper, high, 2026-12-08T21:07:59Z)
- Tests run: U4-living-docs: docs-check ship ok, commits b72db9f to 53bdfec (2026-12-08T21:07:59Z)
- Deviation: the Mac check needs 12 events, as a customer with an order cannot be deleted. REQ-006 now says so (2026-12-08T21:07:59Z)
- Deviation: the api-events manifest uses type library, which the template enum lacks. Backlog 0000037 holds the durable outbox gap (2026-12-08T21:07:59Z)
- Batches: 3. U1 alone, then U2 alone, then U3, U4, and the improve review (2026-12-08T21:07:59Z)
- Tests run: full suite: 92 passed, 0 failed (lint, typecheck, 54 unit, 38 system, exit 0) (2026-12-08T21:08:30Z)
- Complete: P2 (2026-12-08T21:08:30Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-08T21:08:32Z` |
| End | `2026-12-08T21:12:41Z` |
| Wall clock | `4` |
| Wall clock (s) | `249` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Library audit: ajv direct is on the avoid list. api-events follows the core-api exception in ADR-0006 and its quirks.md (2026-12-08T21:09:22Z)
- Tests run: clean clone: lint, typecheck, 54 unit, and 38 system passed, exit 0. Baseline check: no new suite (2026-12-08T21:09:22Z)
- Archetype gates: no gates installed, exit 0. npm audit: 0 vulnerabilities (2026-12-08T21:09:22Z)
- In progress: P3 docs edit pass (2026-12-08T21:09:22Z)
- Verify: 14 criteria verified and 1 not-verifiable (REQ-006 AC-1 needs AWS). 2 probe cycles fixed the script, not the code (2026-12-08T21:11:51Z)
- Security: 0 critical, 0 high, 1 medium, 4 low. Reports committed in 5d5eae0 and b8e8e77 (2026-12-08T21:11:51Z)
- Docs edit pass: 22 docs, 3 cycles, prose-check exit 0, commits b2f9bca and 0bcb1f6 (2026-12-08T21:12:41Z)
- Accepted: every criterion passes or is not-verifiable with a reason. No critical or high finding is open (2026-12-08T21:12:41Z)
- Complete: P3 (2026-12-08T21:12:41Z)
- Done: P3 docs edit pass (content, primary, high, 2026-12-08T21:12:47Z)
- Deviation: build-log-check flags the P2 start against pack commit 1806eef, which is not P2 work. Backlog 0000038 files the gap (2026-12-08T21:13:07Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-08T21:13:16Z` |
| End | `2026-12-09T03:30:06Z` |
| Wall clock | `376` |
| Wall clock (s) | `22610` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 3. One P2 rework on REQ-003 and two P3 verify script cycles (2026-12-08T21:13:32Z)
- Complete: P4 (2026-12-08T21:13:32Z)
- Blocked: build-log-check fails check 10 on P2 Start. Pack commit 1806eef counts as P2 work. Every fix needs a pack edit, a false time, or a history rewrite (2026-12-08T21:13:46Z)
- Resolved: the human chose option 2. Ship goes on, and the log keeps the check 10 finding as a known false positive. Backlog 0000038 holds the fix (2026-12-09T01:46:23Z)

- P4 closed: 2026-12-09T03:30:06Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `1302` |
| Total wall clock (s) | `78178` |
| Total agents spawned | `10` |
| Total MCP calls | `0` |
| Phases using parallelism | `1` |
| Primary tier agent calls | `10` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `3` |
| Phases skipped | `none` |
- CI duration: 42s (run 48207863840, 2026-12-09T03:30:24Z)
- Merged: PR #5 (2026-12-09T03:30:06Z)
