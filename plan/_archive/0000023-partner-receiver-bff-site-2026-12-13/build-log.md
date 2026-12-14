---
title: "Build Log - 0000023-partner-receiver-bff-site"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000023-partner-receiver-bff-site

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000023-partner-receiver-bff-site` |
| Pipeline start | `2026-12-13T03:20:05Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-13T03:20:05Z` |
| End | `2026-12-13T03:25:08Z` |
| Wall clock | `5` |
| Wall clock (s) | `303` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone suite started on 8b6018b, output at the session scratchpad baseline.log, against Svix server v1.105.0 in Docker (2026-12-13T03:20:55Z)
- Backlog: 0000013 pulled in. Its verified receiver with a 401 on a bad signature and a repeat check serves row 6 (2026-12-13T03:21:15Z)
- Backlog: 0000011 left. A typed core-api client is not part of row 6. The test rounds after row 8 weigh it (ADR-0016) (2026-12-13T03:21:15Z)
- Backlog: 0000015 left for row 7. 0000017 left for row 8 (2026-12-13T03:21:15Z)
- Backlog: 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, and 0000040 left for the test rounds (ADR-0016) (2026-12-13T03:21:15Z)
- Backlog: 0000030 and 0000038 left. Both need a pack change (2026-12-13T03:21:15Z)
- Backlog review: the 5 entries older than 5 days still apply, so each one stays (2026-12-13T03:21:15Z)
- Baseline: the suite passed on 8b6018b with exit 0. The runner prints Vitest and Playwright totals, so the agent wrote the file by hand (2026-12-13T03:22:01Z)
- P0 exchange (problem): Q: who uses row 6 and for what? / A: a partner runs a receiver that checks each Svix delivery and keeps it, plus a BFF and a site to see what arrived. Source: north star goal table and roadmap row 6 (2026-12-13T03:22:32Z)
- P0 exchange (tenancy): Q: one shared receiver or one per partner? / A: one process per partner, set up from its own settings. The north star asks for a receiving API for each partner, and a partner owns its receiver in practice (2026-12-13T03:22:32Z)
- P0 exchange (checks): Q: what must the receiver check? / A: the endpoint auth header from ADR-0018, then the Svix signature with the endpoint secret, then the event schema from api-events. A bad auth or signature gets 401. A repeat svix-id stores nothing new. Source: backlog 0000013 and ADR-0018 (2026-12-13T03:22:33Z)
- P0 exchange (storage): Q: where do received events live? / A: in memory in the receiver, capped at a fixed count. The north star allows no database. The receiver owns the store, and the BFF reads it through the receiver API (2026-12-13T03:22:33Z)
- P0 exchange (sizing): Q: does row 6 fit the 8-point budget? / A: no. Receiver L 4, BFF M 2, site M 2, and system tests M 2 make 10. The site moves to new row 0000041. Row 6 keeps the receiver, the BFF, and the system tests at 8 (2026-12-13T03:22:33Z)
- P0 exchange (acceptance): Q: what proves the row? / A: 10 criteria. System tests send Svix messages to one endpoint per auth option, and each receiver keeps each message once. Unit tests cover each check (2026-12-13T03:23:35Z)
- P0 exchange (scope): Q: what is out? / A: the site (row 0000041), tracing (row 8), storage beyond memory, and BFF sign-in (2026-12-13T03:23:35Z)
- P0 exchange (NFR): Q: which measurable targets? / A: receipt p95 under 50 ms, delivery delay p95 under 2 s, and BFF list p95 under 100 ms with 1000 events. The brief names each sample size (2026-12-13T03:23:44Z)
- Scope Lock (happy path): a registered endpoint gets a Svix message, the receiver checks and keeps it, and the BFF lists it [source: agent] (2026-12-13T03:23:55Z)
- Scope Lock (first-run path): the receiver starts empty, the BFF list is empty, and the summary shows zero counts [source: agent] (2026-12-13T03:23:55Z)
- Scope Lock (cross-session continuity): a receiver restart empties the store, and Svix keeps each message for a resend [source: agent] (2026-12-13T03:23:55Z)
- Scope Lock (error path): a bad auth or signature gets 401, a bad payload gets 400, and a repeat gets 204. A receiver outage gives a BFF 502 [source: agent] (2026-12-13T03:24:08Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-13T03:24:08Z)
- Design confirmed: agent (2026-12-13T03:25:02Z) (2026-12-13T03:25:02Z)
- Complete: P0 (2026-12-13T03:25:08Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-13T03:25:15Z` |
| End | `2026-12-13T03:35:32Z` |
| Wall clock | `10` |
| Wall clock (s) | `617` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- In progress: P1 artifact set (subagent) (2026-12-13T03:28:01Z)
- Done: P1 artifact set (content, primary, high, 2026-12-13T03:35:32Z). 7 requirements, 4 ADRs, and the plan set (2026-12-13T03:35:32Z)
- Decision: the receiver list reply carries stats over the whole store, so the BFF summary keeps one receiver call (ADR-0021) (2026-12-13T03:35:32Z)
- Complete: P1 (2026-12-13T03:35:32Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-13T03:35:42Z` |
| End | `2026-12-13T12:18:12Z` |
| Wall clock | `522` |
| Wall clock (s) | `31350` |
| Model tier | primary |
| Skills loaded | ravintio-implement,ravintio-test-writer,ravintio-implementer,ravintio-refactor |
| Agents spawned | `8` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U1-scaffold (2026-12-13T03:36:06Z)
- GREEN: U1-scaffold (2026-12-13T03:36:31Z)
- Done: U1-scaffold (content, inline, none, 2026-12-13T03:36:31Z)
- Tests run: U1-scaffold: two test-u1-scaffold.test.ts files 2 passed, typecheck and lint exit 0 (2026-12-13T03:36:31Z)
- In progress: U2-receiver-core test-writer (2026-12-13T03:36:46Z)
- In progress: U3-bff-core test-writer (2026-12-13T03:36:47Z)
- RED: U3-bff-core (2026-12-13T03:39:58Z)
- Done: U3-bff-core test-writer (test, cheaper, high, 2026-12-13T03:39:58Z) (2026-12-13T03:39:58Z)
- Tests run: REQ-505: test-req-505-bff-views.test.ts, 64 cases, exit 1 (RED) on the missing app module (2026-12-13T03:39:58Z)
- In progress: U3-bff-core implementer (2026-12-13T03:39:58Z)
- GREEN: U3-bff-core (2026-12-13T03:42:26Z)
- Done: U3-bff-core implementer (code, cheaper, high, 2026-12-13T03:42:26Z) (2026-12-13T03:42:26Z)
- Tests run: REQ-505: 2 unit files, 65 passed. Typecheck and lint exit 0 (2026-12-13T03:42:26Z)
- Deviation: the BFF answers 404 for an id outside the contract pattern and sends Vary Origin with its CORS header. U5 records both (2026-12-13T03:42:26Z)
- In progress: U3-bff-core refactor (2026-12-13T03:42:26Z)
- RED: U2-receiver-core (2026-12-13T03:42:46Z)
- Done: U2-receiver-core test-writer (test, cheaper, high, 2026-12-13T03:42:46Z) (2026-12-13T03:42:47Z)
- Tests run: REQ-501 to REQ-504: 4 unit files, 97 cases, exit 1 (RED) on the missing app module (2026-12-13T03:42:47Z)
- In progress: U2-receiver-core implementer (2026-12-13T03:42:47Z)
- Deviation: each service exports loadSettings, so REQ-501 now names both by path (2026-12-13T03:43:07Z)
- GREEN: U2-receiver-core (2026-12-13T03:46:28Z)
- Done: U2-receiver-core implementer (code, cheaper, high, 2026-12-13T03:46:28Z) (2026-12-13T03:46:28Z)
- Tests run: REQ-501 to REQ-504: 5 unit files, 98 passed. Typecheck and lint exit 0 (2026-12-13T03:46:28Z)
- Deviation: the receiver also redacts svix-signature and svix-timestamp in logs. An unknown or malformed event id gets 404. U5 records both (2026-12-13T03:46:28Z)
- In progress: U2-receiver-core refactor (2026-12-13T03:46:28Z)
- Improve: REQ-505: cycle 1: receiver stats outside the contract now give 502: suite pass (2026-12-13T03:48:01Z)
- Improve: REQ-505: cycle 2: the 2 s cap now covers the reply body: suite pass (2026-12-13T03:48:01Z)
- Done: U3-bff-core refactor (code, primary, high, 2026-12-13T03:48:01Z) (2026-12-13T03:48:01Z)
- Tests run: REQ-501 and REQ-505: BFF 2 unit files, 71 passed. The BFF settings and health blocks now carry the REQ-501 name (2026-12-13T03:48:01Z)
- Rework: REQ-502 (U2-receiver-core): request log lines held the Host header, the client address, and the query string. A custom serializer now logs the method and route only (2026-12-13T03:51:27Z)
- Improve: REQ-501 to REQ-504: cycle 1: request log fields cut to the method and route: suite pass (2026-12-13T03:51:27Z)
- Improve: REQ-501 to REQ-504: cycle 2: no change worth making (2026-12-13T03:51:27Z)
- Done: U2-receiver-core refactor (code, primary, high, 2026-12-13T03:51:27Z) (2026-12-13T03:51:27Z)
- Tests run: REQ-501 to REQ-504: 5 unit files, 99 passed. Typecheck and lint exit 0 (2026-12-13T03:51:27Z)
- In progress: U4-system-tests (2026-12-13T03:51:39Z)
- In progress: U5-living-docs (2026-12-13T03:51:39Z)
- RED: U4-system-tests (2026-12-13T03:56:47Z)
- GREEN: U4-system-tests (2026-12-13T03:56:53Z)
- Done: U4-system-tests (code, primary, high, 2026-12-13T03:56:53Z)
- Deviation: the system spec starts the BFF itself, so AC-3 can scan its log (2026-12-13T03:56:53Z)
- Tests run: REQ-506: src/partner-receiver/tests/system/req-506-system-receiver-flow.spec.ts (2026-12-13T03:56:53Z)
- RED: U5-living-docs (2026-12-13T12:14:45Z)
- GREEN: U5-living-docs (2026-12-13T12:14:46Z)
- Done: U5-living-docs (docs, primary, high, 2026-12-13T12:14:46Z)
- Deviation: the guide section is Partner receiver and BFF check, so REQ-507 now uses that name (2026-12-13T12:14:46Z)
- Tests run: REQ-507: src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts (2026-12-13T12:14:46Z)
- Deviation: the first full suite failed to reach Svix after a container restart. The agent restarted Svix and reran it (2026-12-13T12:18:12Z)
- Tests run: full suite: 493 passed, 0 failed (2026-12-13T12:18:12Z)
- Complete: P2 (2026-12-13T12:18:12Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-13T12:18:32Z` |
| End | `2026-12-13T12:22:48Z` |
| Wall clock | `4` |
| Wall clock (s) | `256` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Verification: 20 of 20 criteria verified by execution, 0 not verifiable (2026-12-13T12:21:43Z)
- Tests run: clean clone full suite at P2 end covers P3: lint, typecheck, 441 unit, 52 system passed, exit 0. No OS gap line. Baseline check: no new failure (2026-12-13T12:22:48Z)
- Skipped: build (the stack runs TypeScript through tsx and declares no build script. Typecheck covers compilation) (2026-12-13T12:22:48Z)
- Backlog: 0000042 filed. The security review left S-001 to S-005, S-007, S-008, and S-011 open for production (2026-12-13T12:22:48Z)
- Done: P3 docs edit pass (content, primary, high). The pass took 2 cycles and made 6 edits in 6 files. prose-check exit 0 on 28 files (2026-12-13T12:22:48Z)
- Complete: P3 (2026-12-13T12:22:48Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-13T12:22:56Z` |
| End | `2026-12-14T06:02:07Z` |
| Wall clock | `1059` |
| Wall clock (s) | `63551` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 0 in P3. P2 had 1 rework, the Svix restart (2026-12-13T12:23:10Z)
- Complete: P4 (2026-12-13T12:23:10Z)

- P4 closed: 2026-12-14T06:02:07Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `1602` |
| Total wall clock (s) | `96122` |
| Total agents spawned | `11` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `11` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `0` |
| Phases skipped | `none` |
- CI duration: 18s (run 49109164409, 2026-12-14T06:02:37Z)
- Merged: PR #8 (2026-12-14T06:02:07Z)
