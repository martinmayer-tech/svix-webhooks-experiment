---
title: "Build Log - 0000065-endpoint-control"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000065-endpoint-control

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000065-endpoint-control` |
| Pipeline start | `2026-12-31T11:11:59Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `fast` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:11:59Z` |
| End | `2026-12-31T11:16:18Z` |
| Wall clock | `4` |
| Wall clock (s) | `259` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: the first run started with no Svix server, so the agent stopped it and started it again with test containers (2026-12-31T11:16:17Z)
- Backlog: no entry pulled in. None covers this gap (2026-12-31T11:16:17Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-31T11:16:17Z)
- P0 exchange (problem): Q: what gap does row 24 close? / A: a partner must register again after any change [source: roadmap row 24] (2026-12-31T11:16:17Z)
- P0 exchange (secrets): Q: can a stolen token read a stored auth secret through a URL change? / A: yes, unless a new URL needs the auth again [source: ADR-0018, probe] (2026-12-31T11:16:17Z)
- P0 exchange (rotation): Q: how does a receiver change its secret with no refused delivery? / A: Svix signs with both keys for 24 hours [source: probe] (2026-12-31T11:16:18Z)
- P0 exchange (turn on): Q: do events of the time off arrive later? / A: no, so the page says so [source: probe] (2026-12-31T11:16:18Z)
- P0 exchange (NFR): Q: what targets? / A: no change at a foreign endpoint, and no delivery refused after a rotation [source: agent] (2026-12-31T11:16:18Z)
- Scope Lock (happy path): a partner changes the URL, and the next event reaches the new address [source: agent] (2026-12-31T11:16:18Z)
- Scope Lock (first-run path): a partner registers an endpoint and reads its signing secret on the page [source: agent] (2026-12-31T11:16:18Z)
- Scope Lock (error path): a new URL with no auth gets 400 when the endpoint has an auth option [source: agent] (2026-12-31T11:16:18Z)
- Scope Lock (cross-session continuity): both secrets work while the partner updates its receiver [source: agent] (2026-12-31T11:16:18Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-31T11:16:18Z)
- Version: 0.23.0, a minor bump from 0.22.0 (2026-12-31T11:16:18Z)
- Run speed: fast (2026-12-31T11:16:18Z)
- Design confirmed: agent (2026-12-31T11:16:18Z)
- Complete: P0 (2026-12-31T11:16:18Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:16:18Z` |
| End | `2026-12-31T11:20:59Z` |
| Wall clock | `4` |
| Wall clock (s) | `281` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-31T11:20:59Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:20:59Z` |
| End | `2026-12-31T11:36:09Z` |
| Wall clock | `15` |
| Wall clock (s) | `910` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-control-api (2026-12-31T11:21:02Z)
- GREEN: U1-control-api (2026-12-31T11:25:33Z)
- Rework: REQ-2401 (U1-control-api): the plan missed a test that pins the contract version. The checks fit in auth-options.ts, so no new module exists (2026-12-31T11:25:33Z)
- Tests run: REQ-2401, REQ-2402, REQ-2403: test-req-2401-endpoint-control, req-2401-endpoint-control.spec (2026-12-31T11:25:33Z)
- Done: U1-control-api (code, inline, none, 2026-12-31T11:25:33Z)
- RED: U2-page (2026-12-31T11:25:34Z)
- GREEN: U2-page (2026-12-31T11:27:36Z)
- Tests run: REQ-2404: req-2404-control-page.spec, test-req-2104-disabled-mark (2026-12-31T11:27:36Z)
- Correction: the replay spec failed once in 60 runs, because Chromium drops :00 seconds. The agent fixed its date (2026-12-31T11:27:36Z)
- Done: U2-page (code, inline, none, 2026-12-31T11:27:36Z)
- RED: U3-whole-system (2026-12-31T11:27:36Z)
- GREEN: U3-whole-system (2026-12-31T11:28:20Z)
- Tests run: REQ-2405: req-2405-no-lost-event.spec (2026-12-31T11:28:20Z)
- Correction: U3-whole-system proves code that U1 and U2 built, so its spec passed on the first run and had no failing run (2026-12-31T11:28:20Z)
- Done: U3-whole-system (code, inline, none, 2026-12-31T11:28:20Z)
- RED: U4-living-docs (2026-12-31T11:28:20Z)
- GREEN: U4-living-docs (2026-12-31T11:28:35Z)
- Done: U4-living-docs (docs, inline, none, 2026-12-31T11:28:35Z)
- Correction: the GREEN of U4-living-docs came before a clean docs check. The agent fixed three words and one length breach after it (2026-12-31T11:28:41Z)
- Rework: REQ-2401 (U1-control-api): two changes at once could join one URL with the other secret. endpoint-lock.ts runs one at a time (2026-12-31T11:35:48Z)
- Rework: REQ-2404 (U2-page): the page showed a stale secret, named no endpoint after a rotation, and sent fields that did not differ (2026-12-31T11:35:48Z)
- Correction: two suites ran at once on one Svix server, and one portal page test failed. Alone, the suite passed 31 of 31 three times (2026-12-31T11:35:48Z)
- Complete: P2 (2026-12-31T11:36:09Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:36:09Z` |
| End | `2026-12-31T11:42:26Z` |
| Wall clock | `6` |
| Wall clock (s) | `377` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Rework: REQ-2401 (U1-control-api): the lock key held no partner id, so one partner could hold up the endpoint of another. The key now names both (2026-12-31T11:36:45Z)
- Tests run: full suite: 1562 unit and 124 system tests passed in a clean clone of HEAD (2026-12-31T11:42:26Z)
- Docs edit pass: 14 files, 3 cycles, prose-check exit 0 (2026-12-31T11:42:26Z)
- Complete: P3 (2026-12-31T11:42:26Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-31T11:42:26Z` |
| End | `2026-12-31T11:47:18Z` |
| Wall clock | `4` |
| Wall clock (s) | `292` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 4. Each Correction line above names its cause (2026-12-31T11:42:34Z)
- Complete: P4 (2026-12-31T11:42:34Z)

- P4 closed: 2026-12-31T11:47:18Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `35` |
| Total wall clock (s) | `2119` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `4` |
| Phases skipped | `none` |
- CI duration: 39s (run 52958397469, 2026-12-31T11:47:32Z)
- Merged: PR #28 (2026-12-31T11:47:18Z)
