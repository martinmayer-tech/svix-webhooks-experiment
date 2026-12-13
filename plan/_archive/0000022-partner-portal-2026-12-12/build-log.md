---
title: "Build Log - 0000022-partner-portal"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000022-partner-portal

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000022-partner-portal` |
| Pipeline start | `2026-12-12T03:35:32Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-12T03:35:32Z` |
| End | `2026-12-12T09:32:34Z` |
| Wall clock | `357` |
| Wall clock (s) | `21422` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: started 2026-12-12T09:28:50Z, output /tmp/claude-0/s/221906625760/scratchpad/baseline-0000022.txt (2026-12-12T09:28:50Z)
- Baseline: exit 0 in a clean clone at 2026-12-12T09:29:47Z, 87 unit and 41 system tests pass, dispatch p95 734 ms (2026-12-12T09:29:47Z)
- P0 exchange (problem): Q: who uses the portal and for what? / A: a partner developer registers webhook endpoints for their partner account, and an operator onboards each partner. Source: north star row 2 and roadmap row 5. (2026-12-12T09:31:04Z)
- P0 exchange (integrations): Q: where do partner accounts and endpoints live? / A: in Svix. One Svix application per partner (ADR-0014). Endpoints, headers, and signing secrets stay in Svix. The portal holds no store (north-star limit on databases). (2026-12-12T09:31:04Z)
- P0 exchange (auth options): Q: how does each auth option reach the partner? / A: as Svix endpoint headers set through PUT headers. None sets no header. Bearer sets Authorization Bearer. API key sets a named header. Basic sets Authorization Basic. Source: Svix probe, create ignores headers. (2026-12-12T09:31:04Z)
- P0 exchange (secret handling): Q: may the portal return a stored auth secret? / A: no. Svix masks Authorization and X-Api-Key as sensitive. The portal returns the auth type, the header name, and the Basic username only. Source: good practice, OWASP API3. (2026-12-12T09:31:04Z)
- P0 exchange (partner auth): Q: how does a partner prove who they are with no database? / A: an operator token creates a partner and gets back a one-time partner token. The token holds the partner id and a random secret. Svix application metadata holds the SHA-256 hash. The portal compares hashes in constant time. (2026-12-12T09:31:04Z)
- P0 exchange (acceptance): Q: what proves the row? / A: system tests through a real Svix server. A registered endpoint with each auth option receives a delivered webhook carrying the right header. A browser test drives the portal page. (2026-12-12T09:31:04Z)
- P0 exchange (delivery block): Q: can Svix deliver to a local test receiver? / A: only with SVIX_WHITELIST_SUBNETS set. Svix blocks private addresses by default. CI runs Svix on the host network with a loopback allowlist. (2026-12-12T09:31:04Z)
- P0 exchange (URL rule): Q: which endpoint URLs does the portal accept? / A: https always. http only when PORTAL_ALLOW_HTTP is true, for local runs and CI. Source: good practice for webhook targets. (2026-12-12T09:31:04Z)
- P0 exchange (stack): Q: which stack? / A: TypeScript 6, Node 22, Fastify 5, the svix SDK 2.11.2, and one static HTML page with a separate script under a strict CSP. Source: ADR-0002 and ADR-0015. (2026-12-12T09:31:04Z)
- P0 exchange (NFR): Q: which measurable target? / A: p95 under 500 ms for endpoint registration over 20 registrations against the local Svix server. (2026-12-12T09:31:04Z)
- P0 exchange (version): Q: which version? / A: 0.5.0, a minor bump from 0.4.0. The new component starts at 0.5.0 under max-component-version. (2026-12-12T09:31:04Z)
- Scope Lock (happy path): a partner registers a Bearer endpoint, and the next core-api event arrives there with that header [source: agent] (2026-12-12T09:31:12Z)
- Scope Lock (first-run path): with no partner yet, the operator list is empty and the portal page asks for a token [source: agent] (2026-12-12T09:31:12Z)
- Scope Lock (error path): a wrong token gets 401, a bad body gets 400, and a Svix outage gets 502 [source: agent] (2026-12-12T09:31:16Z)
- Scope Lock (cross-session continuity): Svix holds every partner and endpoint, so a portal restart loses nothing [source: agent] (2026-12-12T09:31:12Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-12T09:31:12Z)
- Design confirmed: agent (2026-12-12T09:32:29Z) (2026-12-12T09:32:29Z)
- Complete: P0 (2026-12-12T09:32:34Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-12T09:32:36Z` |
| End | `2026-12-12T09:36:06Z` |
| Wall clock | `3` |
| Wall clock (s) | `210` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Brief AC-7 narrowed in P1: the test sends a Svix message, since row 8 owns the full core-api flow. Source: roadmap row 8. (2026-12-12T09:35:36Z)
- consistency-check: clean. No new dependency. The portal reuses fastify, svix, yaml, and api-events from the workspace. (2026-12-12T09:36:05Z)
- Complete: P1 (2026-12-12T09:36:06Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-12T09:36:11Z` |
| End | `2026-12-12T09:54:25Z` |
| Wall clock | `18` |
| Wall clock (s) | `1094` |
| Model tier | primary |
| Skills loaded | ravintio-implement,ravintio-test-writer,ravintio-implementer,ravintio-refactor |
| Agents spawned | `6` |
| MCP calls | `0` |
| Parallel task batches | `4` |
| Notes | `none` |
- RED: U1-portal-scaffold (2026-12-12T09:36:30Z)
- GREEN: U1-portal-scaffold (2026-12-12T09:36:36Z)
- Done: U1-portal-scaffold (content, inline, none, 2026-12-12T09:36:40Z)
- Tests run: U1-portal-scaffold: test-u1-scaffold.test.ts 1 passed, typecheck and lint exit 0 (2026-12-12T09:36:40Z) (2026-12-12T09:36:40Z)
- In progress: U2-portal-core test-writer (2026-12-12T09:37:40Z) (2026-12-12T09:37:40Z)
- RED: U2-portal-core (2026-12-12T09:42:19Z)
- Done: U2-portal-core test-writer (test, cheaper, high, 2026-12-12T09:42:19Z)
- Tests run: REQ-401 to REQ-404: 4 new unit files, 143 cases, exit 1 (RED) on the missing modules (2026-12-12T09:42:19Z)
- In progress: U2-portal-core implementer (2026-12-12T09:42:19Z)
- GREEN: U2-portal-core (2026-12-12T09:46:07Z)
- Done: U2-portal-core implementer (code, cheaper, high, 2026-12-12T09:46:07Z)
- Tests run: REQ-401 to REQ-404: 5 unit files, 144 passed. Typecheck and lint exit 0 (2026-12-12T09:46:07Z)
- Deviation: svix 2.11.2 sends the event filter as EndpointIn.eventTypes, the wire key for filterTypes (2026-12-12T09:46:07Z)
- In progress: U2-portal-core refactor (2026-12-12T09:46:07Z)
- Rework: REQ-404 (U2-portal-core): a failed header write plus a failed rollback delete left a live endpoint with no auth header. The endpoint now starts disabled until its headers land (2026-12-12T09:46:24Z)
- RED: U3-portal-page (2026-12-12T09:46:36Z)
- Departure: U3-portal-page runs inline beside the U2 refactor. U3 writes only public/ and a new test file, so the two units share no write target (2026-12-12T09:46:39Z)
- Correction: the first U3 RED mark came before the test file landed. The test now runs and fails 4 of 4 (2026-12-12T09:47:11Z)
- GREEN: U3-portal-page (2026-12-12T09:47:19Z)
- Done: U3-portal-page (code, primary, medium, 2026-12-12T09:47:20Z)
- Tests run: REQ-405: test-req-405-portal-page.test.ts 4 passed, lint exit 0 (2026-12-12T09:47:20Z)
- Done: U2-portal-core refactor (code, primary, medium, 2026-12-12T09:48:25Z)
- Tests run: REQ-401 to REQ-405 refactor: 152 passed. Typecheck and lint exit 0. Endpoints with auth start disabled until the headers land. A stray prettier run changed whitespace only (2026-12-12T09:48:25Z)
- Rework: REQ-405 (U2-portal-core): the page script tag gained defer, so the REQ-401 page assertion now expects it (2026-12-12T09:48:25Z)
- In progress: U4-system-tests (2026-12-12T09:48:36Z)
- RED: U4-system-tests (2026-12-12T09:49:14Z)
- GREEN: U4-system-tests (2026-12-12T09:49:34Z)
- Done: U4-system-tests (test, primary, high, 2026-12-12T09:49:34Z)
- Tests run: REQ-405 and REQ-406: 6 system passed against Svix server v1.105.0 with a loopback allowlist. Registration p95 11 ms. Without the allowlist AC-1 fails on its 20 s wait, so the test detects a blocked delivery (2026-12-12T09:49:34Z)
- In progress: REQ-401 to REQ-404 improve cycle 1 (2026-12-12T09:49:42Z)
- In progress: U5-living-docs (2026-12-12T09:49:42Z)
- Rework: REQ-404 (U2-portal-core): a URL with a user name or password passed the check, so the password showed in every endpoint view. Such a URL now gets 400 naming url (2026-12-12T09:51:26Z)
- Improve: REQ-401 to REQ-404: cycle 1: reject URL credentials: suite pass (2026-12-12T09:51:26Z)
- Done: REQ-401 to REQ-404 improve cycle 1 (code, primary, high, 2026-12-12T09:51:26Z)
- Rework: REQ-404 (U2-portal-core): a probe showed Svix refuses more header names than the reserved list held, so those gave 502. The list now covers them and gives 400 (2026-12-12T09:52:33Z)
- Improve: REQ-401 to REQ-404: cycle 2: Bearer scheme in any case, a log line per Svix fault, and a wider reserved list: suite pass (2026-12-12T09:52:33Z)
- Done: REQ-401 to REQ-404 improve cycle 2 (code, primary, high, 2026-12-12T09:52:33Z)
- Tests run: REQ-401 to REQ-404 improve: 163 unit passed, typecheck and lint exit 0 (2026-12-12T09:52:33Z)
- RED: U5-living-docs (2026-12-12T09:53:08Z)
- GREEN: U5-living-docs (2026-12-12T09:53:13Z)
- Done: U5-living-docs (docs, primary, high, 2026-12-12T09:53:13Z)
- Tests run: U5-living-docs: docs-check ship ok, docs-check check ok, prose-check ok on 15 files, version-files ok 0.5.0 (2026-12-12T09:53:13Z)
- Batches: 4. U1 alone, U2 alone, U3 beside the U2 refactor, then U4, U5, and the improve reviews (2026-12-12T09:53:13Z)
- Tests run: full suite: 297 passed, 0 failed (lint, typecheck, 250 unit, 47 system, exit 0 in a clean clone). Registration p95 9 ms, dispatch delay p95 1886 ms (2026-12-12T09:54:17Z)
- Backlog: 0000039 filed. The dispatch delay p95 rose to 1886 ms because the local Svix server holds 49 applications from past test runs (2026-12-12T09:54:17Z)
- Complete: P2 (2026-12-12T09:54:25Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-12T14:51:26Z` |
| End | `2026-12-12T15:00:51Z` |
| Wall clock | `9` |
| Wall clock (s) | `565` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- Tests run: clean clone full suite: lint, typecheck, 250 unit, 47 system passed, exit 0, against Svix server v1.105.0 with a loopback allowlist. No OS gap line. Baseline check: no new failure (2026-12-12T14:53:51Z) (2026-12-12T14:53:51Z)
- Rework: REQ-407 (U5-living-docs): the semantic check found no test for AC-1 or AC-2. A guide test now covers both and fails 2 of 6 on a mutated guide (2026-12-12T14:53:51Z) (2026-12-12T14:53:51Z)
- Rework: REQ-407 (U5-living-docs): run as written, the guide failed twice. The run terminal lacked SVIX_AUTH_TOKEN, so the message send got 401. Svix in Compose has its own loopback, so delivery to 127.0.0.1:4000 failed with Connect. The guide now exports both tokens and delivers through host.docker.internal (2026-12-12T14:58:26Z)
- Deviation: src/webhook-dispatcher/deploy/compose.yaml gains extra_hosts host.docker.internal:host-gateway for Docker Engine. The path joins the design Component Paths (2026-12-12T14:58:26Z)
- In progress: P3 docs edit pass cycle 1 (2026-12-12T14:58:58Z)
- Tests run: clean clone full suite after the REQ-407 rework: lint, typecheck, 258 unit, 47 system passed, exit 0. Registration p95 14 ms. Baseline check: no new failure (2026-12-12T14:59:30Z)
- Skipped: build (the stack runs TypeScript through tsx and declares no build script. Typecheck covers compilation) (2026-12-12T14:59:30Z)
- Backlog: 0000040 filed. The security review left S-001, S-002, S-004, S-005, and S-007 open for production (2026-12-12T14:59:47Z)
- Done: P3 docs edit pass cycle 1 (content, primary, high, 2026-12-12T15:00:21Z). The pass made 9 edits in 6 files. prose-check exit 0 on 20 files (2026-12-12T15:00:21Z)
- Complete: P3 (2026-12-12T15:00:51Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-12T15:00:58Z` |
| End | `2026-12-13T03:19:12Z` |
| Wall clock | `738` |
| Wall clock (s) | `44294` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 2 (P3: the missing REQ-407 test, and the Mac guide that failed when run) (2026-12-12T15:01:21Z)
- Complete: P4 (2026-12-12T15:01:21Z)

- P4 closed: 2026-12-13T03:19:12Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `1423` |
| Total wall clock (s) | `85420` |
| Total agents spawned | `8` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `8` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `2` |
| Phases skipped | `none` |
- CI duration: 16s (run 48988974189, 2026-12-13T03:19:41Z)
- Merged: PR #7 (2026-12-13T03:19:12Z)
