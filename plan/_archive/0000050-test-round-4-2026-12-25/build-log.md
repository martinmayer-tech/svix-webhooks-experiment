---
title: "Build Log - 0000050-test-round-4"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000050-test-round-4

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000050-test-round-4` |
| Pipeline start | `2026-12-25T08:58:35Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-25T08:58:35Z` |
| End | `2026-12-25T09:15:06Z` |
| Wall clock | `16` |
| Wall clock (s) | `991` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Baseline: 834 unit and 81 system tests passed in a clean clone, exit 0 (2026-12-25T09:02:14Z)
- Backlog: 0000054 serves this round in part. Its portal Svix hang shares the A2 fix (2026-12-25T09:14:19Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside thirteen archives (2026-12-25T09:14:19Z)
- P0 exchange (problem): Q: which bugs does round 4 fix? / A: A1 to A4, B1, B2, and C1 to C3, and the portal Svix hang [source: ADR-0016, discovery] (2026-12-25T09:14:19Z)
- P0 exchange (size): Q: do ten fixes fit the 8-point budget? / A: yes. Ten small fixes come to about 6 points [source: product.yml releaseSize medium] (2026-12-25T09:14:19Z)
- P0 exchange (Svix time): Q: how long may one Svix call take? / A: 5 s in total, with the SDK retries turned off [source: dispatcher quirks.md, backlog 0000054] (2026-12-25T09:14:19Z)
- P0 exchange (charset): Q: what does core-api do with a non-UTF-8 body? / A: it refuses a foreign charset and bad UTF-8 bytes with 400 [source: REQ-1101] (2026-12-25T09:14:19Z)
- P0 exchange (raw HTTP): Q: how do services answer malformed raw HTTP? / A: in their own envelope with nosniff, as ADR-0032 sets for router errors [source: ADR-0032] (2026-12-25T09:14:19Z)
- P0 exchange (settings): Q: how does core-api read PORT and HOST? / A: as the other five services do, with one named error line [source: ADR-0023, other contracts] (2026-12-25T09:14:19Z)
- Scope Lock (happy path): every valid request gets the same reply as before, and every write still publishes its event [source: agent] (2026-12-25T09:14:19Z)
- Scope Lock (first-run path): valid settings start each service as today. A bad core-api PORT or HOST stops the start with one line [source: agent] (2026-12-25T09:14:19Z)
- Scope Lock (error path): a hung Svix call fails within about 5 s. A late site reply never overwrites a newer state [source: agent] (2026-12-25T09:14:24Z)
- Scope Lock (cross-session continuity): every service keeps its state in memory, as before. No stored data changes shape [source: agent] (2026-12-25T09:14:24Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-25T09:14:24Z)
- Version: 0.13.0, a minor bump from 0.12.0. Six components move to 0.13.0 (2026-12-25T09:14:24Z)
- Design confirmed: agent (2026-12-25T09:15:06Z)
- Complete: P0 (2026-12-25T09:15:06Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-25T09:15:06Z` |
| End | `2026-12-25T09:25:58Z` |
| Wall clock | `10` |
| Wall clock (s) | `652` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Check: Svix SDK 2.11.2 takes numRetries 0, so the services need no time limit wrapper (ADR-0038) (2026-12-25T09:25:15Z)
- OpenAPI: no contract changes, so the run writes no openapi-spec.yaml (2026-12-25T09:25:15Z)
- Deviation: the site error state cancels every open request, not only the detail one (REQ-1404) (2026-12-25T09:25:15Z)
- Deviation: the design drops package-lock.json and src/README.md from Component Paths, since no unit edits them (2026-12-25T09:25:15Z)
- Deviation: an oversized header gets 400 in the envelope, not 431, since no contract lists 431 (ADR-0039) (2026-12-25T09:25:15Z)
- Complete: P1 (2026-12-25T09:25:58Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-25T09:25:58Z` |
| End | `2026-12-25T09:43:37Z` |
| Wall clock | `17` |
| Wall clock (s) | `1059` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `7` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- RED: U5-bff-raw-errors (2026-12-25T09:27:38Z)
- RED: U1-core-api-input-and-settings (2026-12-25T09:27:41Z)
- RED: U3-portal-bounded-svix (2026-12-25T09:27:49Z)
- GREEN: U5-bff-raw-errors (2026-12-25T09:27:58Z)
- RED: U6-receiver-raw-errors (2026-12-25T09:28:02Z)
- GREEN: U3-portal-bounded-svix (2026-12-25T09:28:05Z)
- GREEN: U1-core-api-input-and-settings (2026-12-25T09:28:20Z)
- Tests run: REQ-1405: src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts, full BFF suite 114 passed (2026-12-25T09:28:24Z)
- Deviation: U5 answers a missing Host in an onRequest hook, since Node answers it before clientError fires (2026-12-25T09:28:24Z)
- Done: U5-bff-raw-errors (code, primary, high, 2026-12-25T09:28:24Z)
- RED: U2-dispatcher-svix-and-robustness (2026-12-25T09:28:28Z)
- Tests run: REQ-1402: src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts (2026-12-25T09:28:46Z)
- Done: U3-portal-bounded-svix (code, primary, high, 2026-12-25T09:28:46Z)
- RED: U4-site-late-replies-and-raw-errors (2026-12-25T09:29:03Z)
- Tests run: REQ-1401: src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts, core-api Vitest suite, req-004 spec (2026-12-25T09:29:20Z)
- Done: U1-core-api-input-and-settings (code, primary, high, 2026-12-25T09:29:20Z)
- GREEN: U6-receiver-raw-errors (2026-12-25T09:29:22Z)
- Tests run: REQ-1405: src/partner-receiver/tests/unit/test-req-1405-raw-http-errors.test.ts (2026-12-25T09:29:22Z)
- Deviation: U6 answers a missing Host in an onRequest hook, since Node answers it before clientError fires (2026-12-25T09:29:22Z)
- Done: U6-receiver-raw-errors (code, primary, high, 2026-12-25T09:29:22Z)
- GREEN: U4-site-late-replies-and-raw-errors (2026-12-25T09:29:30Z)
- Deviation: U1 commit 0044bb9 holds the U6 receiver files too, since both units staged into one git index (2026-12-25T09:29:48Z)
- Tests run: REQ-1404: src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts (2026-12-25T09:30:55Z)
- Tests run: REQ-1405: src/partner-site/tests/unit/test-req-1405-raw-http-errors.test.ts (2026-12-25T09:30:55Z)
- Tests run: partner-site: 78 unit passed, 14 system passed, typecheck and eslint clean (2026-12-25T09:30:55Z)
- Deviation: U4 answers a missing Host in an onRequest hook, since Node answers it before clientError fires (2026-12-25T09:30:55Z)
- Done: U4-site-late-replies-and-raw-errors (code, primary, high, 2026-12-25T09:31:05Z)
- GREEN: U2-dispatcher-svix-and-robustness (2026-12-25T09:32:17Z)
- Tests run: REQ-1402: src/webhook-dispatcher/tests/unit/test-req-1402-bounded-svix-calls.test.ts (2026-12-25T09:32:17Z)
- Tests run: REQ-1403: src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts (2026-12-25T09:32:17Z)
- Deviation: U2 answers POST /health with 404, as no POST route matches, where REQ-1403 AC-1 said 400 (2026-12-25T09:32:21Z)
- Done: U2-dispatcher-svix-and-robustness (code, primary, high, 2026-12-25T09:32:21Z)
- RED: U7-living-docs (2026-12-25T09:33:13Z)
- GREEN: U7-living-docs (2026-12-25T09:40:25Z)
- Tests run: U7: docs-check ship and check pass (2026-12-25T09:40:25Z)
- Deviation: U7 edits docs/component-registry.md outside its Writes, since docs-check ship flags it after the manifest edits (2026-12-25T09:40:25Z)
- Done: U7-living-docs (docs, primary, medium, 2026-12-25T09:40:25Z)
- Tests run: full suite: 968 passed, 0 failed. 887 unit and 81 system tests in a clean clone (2026-12-25T09:43:37Z)
- Complete: P2 (2026-12-25T09:43:37Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-25T09:43:37Z` |
| End | `2026-12-25T10:03:24Z` |
| Wall clock | `19` |
| Wall clock (s) | `1187` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- Docs edit pass: 33 files checked against the code. 3 claims corrected and 1 style break fixed in 3 commits (2026-12-25T09:46:38Z)
- RED: U2-dispatcher-svix-and-robustness (2026-12-25T09:53:31Z)
- GREEN: U2-dispatcher-svix-and-robustness (2026-12-25T09:54:24Z)
- Rework: REQ-1402 (U2-dispatcher-svix-and-robustness): S-001 the Svix page loop stops on a repeated iterator (2026-12-25T09:54:24Z)
- Tests run: REQ-1402: webhook-dispatcher test-req-1402-bounded-svix-calls.test.ts and the whole unit suite (2026-12-25T09:54:24Z)
- RED: U3-portal-bounded-svix (2026-12-25T09:55:35Z)
- GREEN: U3-portal-bounded-svix (2026-12-25T09:56:07Z)
- Rework: REQ-1402 (U3-portal-bounded-svix): S-001 the Svix page loop stops on a repeated iterator (2026-12-25T09:56:07Z)
- Tests run: REQ-1402: partner-portal test-req-1402-bounded-svix-calls.test.ts and the whole unit suite (2026-12-25T09:56:07Z)
- Done: U3-portal-bounded-svix (code, primary, high, 2026-12-25T09:56:07Z)
- RED: U2-dispatcher-svix-and-robustness (2026-12-25T09:56:29Z)
- GREEN: U2-dispatcher-svix-and-robustness (2026-12-25T09:56:55Z)
- Rework: REQ-1403 (U2-dispatcher-svix-and-robustness): S-002 the delete catch logs any thrown value through describeThrown (2026-12-25T09:56:55Z)
- Tests run: REQ-1403: webhook-dispatcher test-req-1403-dispatcher-robustness.test.ts and the whole unit suite (2026-12-25T09:56:55Z)
- Done: U2-dispatcher-svix-and-robustness (code, primary, high, 2026-12-25T09:56:55Z)
- RED: U1-core-api-input-and-settings (2026-12-25T09:57:35Z)
- GREEN: U1-core-api-input-and-settings (2026-12-25T09:58:16Z)
- Rework: REQ-1401 (U1-core-api-input-and-settings): S-003 HOST takes an IP or host name, and the start line omits it (2026-12-25T09:58:16Z)
- Tests run: REQ-1401: core-api test-req-1401-core-api-input-and-settings.test.ts and the whole unit suite (2026-12-25T09:58:16Z)
- Done: U1-core-api-input-and-settings (code, primary, high, 2026-12-25T09:58:16Z)
- Security review: 2 low and 2 informational findings. P3 fixed S-001 to S-003, and ADR-0039 records S-004 (2026-12-25T10:03:24Z)
- Verification: 6 of 6 brief criteria verified by probe reruns (2026-12-25T10:03:24Z)
- Tests run: full suite: 977 passed, 0 failed. 896 unit and 81 system tests in a clean clone (2026-12-25T10:03:24Z)
- Complete: P3 (2026-12-25T10:03:24Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-25T10:03:37Z` |
| End | `2026-12-25T10:08:36Z` |
| Wall clock | `4` |
| Wall clock (s) | `299` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1. One P3 rework on 3 requirements for 3 security findings (2026-12-25T10:03:38Z)
- Complete: P4 (2026-12-25T10:03:38Z)

- P4 closed: 2026-12-25T10:08:36Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `70` |
| Total wall clock (s) | `4201` |
| Total agents spawned | `14` |
| Total MCP calls | `0` |
| Phases using parallelism | `3` |
| Primary tier agent calls | `14` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 27s (run 51767556282, 2026-12-25T10:09:02Z)
- Merged: PR #16 (2026-12-25T10:08:36Z)
