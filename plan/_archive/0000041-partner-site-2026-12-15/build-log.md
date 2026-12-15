---
title: "Build Log - 0000041-partner-site"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000041-partner-site

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000041-partner-site` |
| Pipeline start | `2026-12-15T03:15:25Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-15T03:15:25Z` |
| End | `2026-12-15T03:18:16Z` |
| Wall clock | `2` |
| Wall clock (s) | `171` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: started in a clean clone of 8c6198a. Output at the scratchpad file baseline-0000041.log (2026-12-15T03:16:04Z)
- Backlog: no entry serves row 7. All 13 stay, each for a later row or the test rounds (2026-12-15T03:16:28Z)
- P0 exchange (problem): Q: what gap does row 7 close? / A: the north star asks for a website per partner. The BFF serves views, but no page shows them yet [source: north star, roadmap row 7] (2026-12-15T03:16:58Z)
- P0 exchange (stories): Q: who uses the site and how? / A: a partner opens the site, reads the summary and the list, filters by type, pages, and opens one webhook [source: BFF contract] (2026-12-15T03:16:58Z)
- P0 exchange (stack): Q: which frontend stack? / A: a static page with plain JavaScript, served by a Fastify service, as the portal does. No framework or build step [source: ADR-0002, partner-portal] (2026-12-15T03:16:58Z)
- P0 exchange (integration): Q: does the browser call the BFF or the site server? / A: the browser calls the BFF across origins. The BFF already allows one origin through BFF_ALLOWED_ORIGIN [source: ADR-0023] (2026-12-15T03:16:59Z)
- P0 exchange (security): Q: how does the page show partner data safely? / A: it writes event values with textContent only, never innerHTML. The page policy limits connect-src to the BFF origin [source: good practice] (2026-12-15T03:16:59Z)
- P0 exchange (tests): Q: how do Playwright tests feed events? / A: signed deliveries go straight to a real receiver, read by a real BFF. Row 9 owns the full Svix flow [source: roadmap rows 7 and 9] (2026-12-15T03:16:59Z)
- P0 exchange (NFR): Q: what speed target? / A: the page lists 20 of 1000 stored events within 1 s. That is p95 over 20 Chromium loads [source: good practice] (2026-12-15T03:17:01Z)
- P0 exchange (size): Q: does row 7 fit the 8-point budget? / A: yes, at 7 points over six stories [source: product.yml releaseSize medium] (2026-12-15T03:17:01Z)
- Baseline: 441 unit and 52 system tests passed, exit 0. No failures (2026-12-15T03:17:33Z)
- Scope Lock (happy path): the partner opens the site, reads the summary and the newest webhooks, filters, pages, and opens one [source: agent] (2026-12-15T03:17:37Z)
- Scope Lock (first-run path): with no event stored, the page shows No webhooks yet. and a summary of zero [source: agent] (2026-12-15T03:17:37Z)
- Scope Lock (error path): when the BFF fails, the page shows The webhook service is not reachable. and no rows [source: agent] (2026-12-15T03:17:37Z)
- Scope Lock (cross-session continuity): the page keeps no state, so a reload reads the BFF again [source: agent] (2026-12-15T03:17:38Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-15T03:17:38Z)
- Adoption mode: standard-iterative. Signal: six components in src/ beside six archives (2026-12-15T03:18:15Z)
- Version: 0.7.0, a minor bump from 0.6.0 (2026-12-15T03:18:15Z)
- Design confirmed: agent (2026-12-15T03:18:15Z)
- Complete: P0 (2026-12-15T03:18:16Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-15T03:18:23Z` |
| End | `2026-12-15T03:26:02Z` |
| Wall clock | `7` |
| Wall clock (s) | `459` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Done: P1 artifact set (content, primary, high). 6 requirements, ADR-0024, and the plan set (2026-12-15T03:26:02Z)
- Complete: P1 (2026-12-15T03:26:02Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-15T03:26:10Z` |
| End | `2026-12-15T03:46:56Z` |
| Wall clock | `20` |
| Wall clock (s) | `1246` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U1-scaffold (2026-12-15T03:26:20Z)
- GREEN: U1-scaffold (2026-12-15T03:26:26Z)
- Done: U1-scaffold (content, inline, none, 2026-12-15T03:26:26Z)
- Tests run: U1: src/partner-site/tests/unit/test-u1-scaffold.test.ts (2026-12-15T03:26:29Z)
- In progress: U2-site-core (2026-12-15T03:26:49Z)
- RED: U2-site-core (2026-12-15T03:29:14Z)
- GREEN: U2-site-core (2026-12-15T03:30:09Z)
- Done: U2-site-core (code, primary, high, 2026-12-15T03:34:02Z)
- Deviation: a failed detail call shows the error state and clears the page. Loading text shows for list calls only. U4 records both (2026-12-15T03:34:02Z)
- Tests run: REQ-601: src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts (2026-12-15T03:34:02Z)
- In progress: U3-system-tests (2026-12-15T03:34:35Z)
- In progress: U4-living-docs (2026-12-15T03:34:35Z)
- RED: U4-living-docs (2026-12-15T03:39:02Z)
- GREEN: U4-living-docs (2026-12-15T03:39:09Z)
- Done: U4-living-docs (docs, primary, high, 2026-12-15T03:39:09Z)
- Deviation: the site guide section continues from the receiver and BFF check, so REQ-606 now says so (2026-12-15T03:39:09Z)
- Tests run: REQ-606: src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts (2026-12-15T03:39:09Z)
- RED: U3-system-tests (2026-12-15T03:43:12Z)
- GREEN: U3-system-tests (2026-12-15T03:43:27Z)
- Done: U3-system-tests (code, primary, high, 2026-12-15T03:43:27Z)
- Tests run: REQ-602 to REQ-605: src/partner-site/tests/system/req-602-summary-and-list.spec.ts and three more specs (2026-12-15T03:43:27Z)
- Deviation: the first full suite failed REQ-305 AC-3 at 2472 ms. The local Svix held 37 stale applications (backlog 0000039). After the agent cleared them, the dispatcher p95 was 129 ms (2026-12-15T03:46:56Z)
- Tests run: full suite: 559 passed, 0 failed (2026-12-15T03:46:56Z)
- Complete: P2 (2026-12-15T03:46:56Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-15T03:47:03Z` |
| End | `2026-12-15T03:51:26Z` |
| Wall clock | `4` |
| Wall clock (s) | `263` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Tests run: clean clone full suite at P2 end covers P3: lint, typecheck, 493 unit, 66 system passed, exit 0. No OS gap line. Baseline check: no new failure (2026-12-15T03:51:26Z)
- Verification: 17 of 17 criteria verified by execution. Safari and Chrome on a Mac stay with the Mac guide (2026-12-15T03:51:26Z)
- Skipped: build (the stack runs TypeScript through tsx and declares no build script. Typecheck covers compilation) (2026-12-15T03:51:26Z)
- Backlog: 0000043 filed. The security review left S-001 to S-003, S-005, S-006, and S-008 open for production (2026-12-15T03:51:26Z)
- Done: P3 docs edit pass (content, primary, high). The pass took 2 cycles and made 9 edits in 6 files. prose-check exit 0 on 16 files (2026-12-15T03:51:26Z)
- Complete: P3 (2026-12-15T03:51:26Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-15T03:51:32Z` |
| End | `2026-12-15T22:26:06Z` |
| Wall clock | `1114` |
| Wall clock (s) | `66874` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 0 in P3. P2 had one suite rerun after stale Svix applications (2026-12-15T03:51:44Z)
- Complete: P4 (2026-12-15T03:51:44Z)

- P4 closed: 2026-12-15T22:26:06Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `1150` |
| Total wall clock (s) | `69041` |
| Total agents spawned | `6` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `6` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `0` |
| Phases skipped | `none` |
- CI duration: 17s (run 49458472555, 2026-12-15T22:26:16Z)
- Merged: PR #9 (2026-12-15T22:26:06Z)
