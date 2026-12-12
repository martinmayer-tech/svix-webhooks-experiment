---
title: "Build Log - 0000021-svix-webhook-dispatch"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000021-svix-webhook-dispatch

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000021-svix-webhook-dispatch` |
| Pipeline start | `2026-12-09T03:30:38Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-09T03:30:38Z` |
| End | `2026-12-12T03:10:19Z` |
| Wall clock | `4299` |
| Wall clock (s) | `257981` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone run started, output at the session scratchpad baseline-0000021.log (2026-12-09T03:30:51Z)
- Flag: the session environment holds AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY. The agent read only the names and uses neither (2026-12-09T03:31:28Z)
- Baseline: clean clone passed lint, typecheck, 54 unit, and 38 system tests. No failures (2026-12-09T03:31:32Z)
- Backlog 0000009: pull in. It serves this row, with EventBridge in place of Kafka (2026-12-09T03:31:51Z)
- Backlog 0000011, 0000013, 0000015, 0000017: leave. Rows 6 to 8 serve them (2026-12-09T03:31:51Z)
- Backlog 0000029, 0000031 to 0000033, 0000037: leave. Each is a core-api gap outside this row (2026-12-09T03:31:51Z)
- Backlog 0000030, 0000038: leave. North Star owns both pack fixes (2026-12-09T03:31:51Z)
- Supervise: the human added the goal to improve and measure. ADR-0012 defines plan/metrics.md and the improvement rows. P0 resumes at the self-check (2026-12-12T03:06:28Z)
- Toolchain: svix 2.11.2 and @aws-sdk/client-sqs 3.1189.0 are the latest at registry.npmjs.org. svix/svix-server v1.105.0 is the newest image tag. The agent pulled its layers from Docker Hub without a daemon, and the binary runs against the local PostgreSQL 16. (2026-12-12T03:09:07Z)
- Flag: a local Svix JWT appeared in a tool result. The agent signed it with a throwaway secret for a scratch server. It grants nothing outside the session, and the agent commits neither (2026-12-12T03:09:07Z)
- P0 exchange (problem): Q: who needs the dispatch and why / A: partners need a webhook for each core-api change. Events reach EventBridge but go no further. Source: north-star Goal rows 3 and 6, roadmap row 4. (2026-12-12T03:09:07Z)
- P0 exchange (transport): Q: how events leave EventBridge / A: an EventBridge rule on Source core-api targets an SQS queue with a dead-letter queue. The dispatcher long-polls the queue. An API destination needs a public URL the Mac lacks. Source: good practice, ADR-0011. (2026-12-12T03:09:07Z)
- P0 exchange (tenancy): Q: which Svix application gets each message / A: one Svix application per partner, with the partner id as uid. The dispatcher sends each event to every application. Row 5 creates the partner applications. Source: Svix tenancy model, north-star row 2. (2026-12-12T03:09:07Z)
- P0 exchange (event types): Q: how Svix learns the 11 types / A: at start the dispatcher upserts each type with its JSON Schema from api-events. Source: north-star row 3, ADR-0009. (2026-12-12T03:09:07Z)
- P0 exchange (idempotency): Q: how a repeat stays one webhook / A: the Svix message eventId is Detail.id, so Svix refuses a second copy with 409. The dispatcher treats 409 as sent. Source: ADR-0010. (2026-12-12T03:09:07Z)
- P0 exchange (failure): Q: what a Svix outage does / A: the dispatcher keeps the SQS message. It returns after the visibility timeout, and the redrive policy moves it to the dead-letter queue after 5 receives. The dispatcher logs and deletes an invalid Detail. (2026-12-12T03:09:07Z)
- P0 exchange (acceptance): Q: what proves the slice / A: each of the 11 types reaches a real Svix server once per application. A full-flow test chains core-api, fake EventBridge and SQS, the dispatcher, and Svix. (2026-12-12T03:09:07Z)
- P0 exchange (decomposition): Q: does the slice fit the budget / A: yes, 8 of 8 points. Consumer and sender L 4, type registration S 1, settings and health S 1, system tests with Svix in CI M 2. Source: releaseSize medium. (2026-12-12T03:09:07Z)
- P0 exchange (stack): Q: which new pieces / A: a webhook-dispatcher service on Fastify, svix 2.11.2, and @aws-sdk/client-sqs 3.1189.0. Tests and CI run Svix server v1.105.0 on PostgreSQL 16. Source: north-star Limits allow the Svix database. (2026-12-12T03:09:07Z)
- P0 exchange (scope): Q: what is out / A: partner endpoints (row 5), the receiver (row 6), tracing (row 7), and IaC. (2026-12-12T03:09:07Z)
- P0 exchange (nfr): Q: measurable target / A: p95 under 2 s from SQS enqueue to Svix message, over 50 events. (2026-12-12T03:09:07Z)
- P0 exchange (security): Q: secrets and data class / A: SVIX_AUTH_TOKEN comes from the environment only and never reaches a log. CI signs a token from a secret made per run. Logs hold event ids and types, never payloads. Customer data is fake, class confidential. (2026-12-12T03:09:07Z)
- P0 exchange (risks): Q: main risks / A: the SQS fake drifts from AWS (medium, medium), covered by the Mac check. Svix server start in CI is slow or flaky (medium, low), pinned to v1.105.0 with a health wait. (2026-12-12T03:09:07Z)
- Scope Lock (happy path): core-api publishes order.created. The dispatcher sends it to each Svix application, and Svix lists one message for each. [source: agent] (2026-12-12T03:09:46Z)
- Scope Lock (first-run path): with no event types in Svix, the dispatcher registers all 11 at start. With no application, it sends nothing and deletes the message. [source: agent] (2026-12-12T03:09:46Z)
- Scope Lock (error path): Svix is down. The message stays on the queue and returns after the visibility timeout. The redrive policy moves it to the dead-letter queue after 5 receives. [source: agent] (2026-12-12T03:09:46Z)
- Scope Lock (cross-session continuity): SQS and Svix hold all state. A restart resumes from the queue, and a repeat send gets 409 and counts as sent. [source: agent] (2026-12-12T03:09:46Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-12T03:09:46Z)
- Design confirmed: agent (2026-12-12T03:10:19Z)
- Complete: P0 (2026-12-12T03:10:19Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-12T03:10:28Z` |
| End | `2026-12-12T03:14:30Z` |
| Wall clock | `4` |
| Wall clock (s) | `242` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Version: svix 2.11.2 latest at registry.npmjs.org (2026-12-12T03:12:55Z) (2026-12-12T03:12:55Z)
- Version: @aws-sdk/client-sqs 3.1189.0 latest at registry.npmjs.org (2026-12-12T03:12:55Z) (2026-12-12T03:12:55Z)
- Version: svix/svix-server v1.105.0 latest semver tag at registry-1.docker.io (2026-12-12T03:12:55Z) (2026-12-12T03:12:55Z)
- Probe: Svix server v1.105.0 returns 409 for a repeat eventId and for an existing event type (2026-12-12T03:12:55Z) (2026-12-12T03:12:55Z)
- Consistency check: clean (2026-12-12T03:14:30Z)
- Complete: P1 (2026-12-12T03:14:30Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-12T03:14:32Z` |
| End | `2026-12-12T03:28:11Z` |
| Wall clock | `13` |
| Wall clock (s) | `819` |
| Model tier | primary |
| Skills loaded | ravintio-implement,ravintio-test-writer,ravintio-implementer,ravintio-refactor |
| Agents spawned | `6` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U1-dispatcher-scaffold (2026-12-12T03:14:54Z)
- GREEN: U1-dispatcher-scaffold (2026-12-12T03:15:03Z)
- Done: U1-dispatcher-scaffold (content, inline, none, 2026-12-12T03:15:07Z)
- Tests run: U1-dispatcher-scaffold: test-u1-scaffold.test.ts 1 passed, typecheck and lint exit 0 (2026-12-12T03:15:07Z)
- In progress: U2-dispatcher-core test-writer (2026-12-12T03:15:44Z)
- RED: U2-dispatcher-core (2026-12-12T03:17:54Z)
- Done: U2-dispatcher-core test-writer (test, haiku, high, 2026-12-12T03:17:54Z)
- Tests run: REQ-301 to REQ-304: 4 new unit files, 31 cases, exit 1 (RED) on the missing modules (2026-12-12T03:17:54Z)
- Rework: REQ-302 (U2-dispatcher-core): the start and stop test stopped the loop before its second poll. The second poll now requests the stop (2026-12-12T03:17:54Z)
- In progress: U2-dispatcher-core implementer (2026-12-12T03:17:54Z)
- GREEN: U2-dispatcher-core (2026-12-12T03:20:14Z)
- Done: U2-dispatcher-core implementer (code, haiku, high, 2026-12-12T03:20:14Z)
- Tests run: REQ-301 to REQ-304: 5 unit files, 31 passed. Typecheck and lint exit 0 (2026-12-12T03:20:14Z)
- Rework: REQ-302 (U2-dispatcher-core): prefer-const failed on the start and stop test. The consumer is now a const (2026-12-12T03:20:14Z)
- Deviation: svix 2.11.2 has no eventType.update, so the registry update calls eventType.upsert. The request timeout option is requestTimeout (2026-12-12T03:20:14Z)
- In progress: U2-dispatcher-core refactor (2026-12-12T03:20:14Z)
- Done: U2-dispatcher-core refactor (code, haiku, medium, 2026-12-12T03:21:28Z)
- Tests run: REQ-301 to REQ-304 refactor: 31 passed. Typecheck and lint exit 0. One wholeNumber parser, one emptyCounts helper, and the start error prints only the Svix URL origin (2026-12-12T03:21:28Z)
- In progress: REQ-301 to REQ-304 improve cycle 1 (2026-12-12T03:21:32Z)
- Rework: REQ-302 (U2-dispatcher-core): a failed delete stopped the rest of the batch and its count line. Each delete now logs its own failure. A new unit test covers it (2026-12-12T03:22:36Z)
- Improve: REQ-301 to REQ-304: cycle 1: one partition pass replaces the invalid-log pass and the result cursor: suite pass (2026-12-12T03:22:36Z)
- Done: REQ-301 to REQ-304 improve cycle 1 (code, primary, high, 2026-12-12T03:22:36Z)
- Tests run: REQ-302 improve: 32 unit passed, typecheck and lint exit 0 (2026-12-12T03:22:36Z)
- In progress: U3-system-tests (2026-12-12T03:23:04Z)
- RED: U3-system-tests (2026-12-12T03:23:27Z)
- GREEN: U3-system-tests (2026-12-12T03:23:50Z)
- Done: U3-system-tests (test, primary, high, 2026-12-12T03:23:50Z)
- Tests run: REQ-305: 3 system passed against Svix server v1.105.0 on the local PostgreSQL 16. Dispatch delay p95 is under 2 s. A wrong JWT secret stops the dispatcher start, so the suite fails as it should (2026-12-12T03:23:50Z)
- In progress: REQ-301 to REQ-304 improve cycle 2 (2026-12-12T03:23:56Z)
- In progress: U4-living-docs (2026-12-12T03:24:04Z)
- Improve: REQ-301 to REQ-304: cycle 2: node:timers/promises replaces two sleep helpers: suite pass (2026-12-12T03:27:03Z)
- Done: REQ-301 to REQ-304 improve cycle 2 (code, primary, high, 2026-12-12T03:27:03Z)
- Rework: REQ-303 (U2-dispatcher-core): the one-at-a-time sender let the p95 reach 2040 ms with 19 local applications. An unbounded burst reached 6660 ms. A pool of 8 calls in flight gives 732 ms with 22 applications (2026-12-12T03:27:03Z)
- Tests run: REQ-301 to REQ-305: 33 unit and 3 system passed, typecheck and lint exit 0 (2026-12-12T03:27:03Z)
- RED: U4-living-docs (2026-12-12T03:27:03Z)
- GREEN: U4-living-docs (2026-12-12T03:27:27Z)
- Done: U4-living-docs (docs, cheaper, high, 2026-12-12T03:27:27Z)
- Tests run: U4-living-docs: docs-check ship ok. The Mac guide is 1360 words, under its 1500 limit (2026-12-12T03:27:27Z)
- Deviation: docs-check flags a version in docs/architecture-overview.md as a history marker, so the overview names no Svix version. ADR-0015 holds it (2026-12-12T03:27:27Z)
- Batches: 3. U1 alone, then U2 alone, then U3, U4, and the improve reviews (2026-12-12T03:27:27Z)
- Tests run: full suite: 128 passed, 0 failed (lint, typecheck, 87 unit, 41 system, exit 0). Create p95 2.32 ms, dispatch delay p95 766 ms (2026-12-12T03:28:11Z)
- Complete: P2 (2026-12-12T03:28:11Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-12T03:28:15Z` |
| End | `2026-12-12T03:31:48Z` |
| Wall clock | `3` |
| Wall clock (s) | `213` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Rework: REQ-306 (U4-living-docs): the compose file published Svix on every interface. It now binds 127.0.0.1 only (2026-12-12T03:30:19Z)
- In progress: P3 docs edit pass cycle 1 (2026-12-12T03:30:22Z)
- Tests run: P3 clean clone: lint, typecheck, 87 unit, and 41 system passed, exit 0. No OS gap. Dispatch delay p95 939 ms (2026-12-12T03:31:27Z)
- Baseline: no failures before the run, so no new or inherited suites (2026-12-12T03:31:28Z)
- Archetype gates: none installed (2026-12-12T03:31:28Z)
- Verify: 8 of 9 brief criteria verified by running Svix, the fake, core-api, and the dispatcher. AC-8 is not-verifiable without AWS and Docker (2026-12-12T03:31:28Z)
- Security: 0 critical, 0 high, 1 medium fixed (S-001 Compose port on loopback), 7 low (2026-12-12T03:31:28Z)
- Docs edit pass: cycle 1: 10 fixes in 9 files, prose-check exit 0, docs-check ship ok (2026-12-12T03:31:44Z)
- Done: P3 docs edit pass cycle 1 (content, primary, high, 2026-12-12T03:31:44Z)
- Complete: P3 (2026-12-12T03:31:48Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-12T03:31:50Z` |
| End | `2026-12-12T03:34:57Z` |
| Wall clock | `3` |
| Wall clock (s) | `187` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1 (P3: the Compose Svix port bound to loopback) (2026-12-12T03:32:06Z)
- Complete: P4 (2026-12-12T03:32:06Z)
- Correction: P2 spawned 6 agents, not 7. The test-writer, implementer, and refactor ran on haiku, the cheaper tier. The 2 reviewers, the docs agent, and the P3 docs pass ran on the primary tier (2026-12-12T03:32:41Z)

- P4 closed: 2026-12-12T03:34:57Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `4324` |
| Total wall clock (s) | `259459` |
| Total agents spawned | `7` |
| Total MCP calls | `0` |
| Phases using parallelism | `1` |
| Primary tier agent calls | `4` |
| Cheaper tier agent calls | `3` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 19s (run 48925760510, 2026-12-12T03:35:12Z)
- Merged: PR #6 (2026-12-12T03:34:57Z)
