---
title: "Build Log - 0000025-end-to-end-proof"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000025-end-to-end-proof

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000025-end-to-end-proof` |
| Pipeline start | `2026-12-20T18:57:58Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-20T18:57:58Z` |
| End | `2026-12-20T19:02:38Z` |
| Wall clock | `4` |
| Wall clock (s) | `280` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean-clone suite started in the background, output in the scratchpad file baseline-0000025.log (2026-12-20T18:58:45Z)
- Backlog: 0000017 pulled in. It serves this row. Its Kafka and Jaeger parts are moot under the north star (2026-12-20T18:59:59Z)
- Backlog: 0000011 discarded. The north star asks for no consumer client, and the core-api contract tests prove the contract (2026-12-20T18:59:59Z)
- Backlog: the other open entries stay for the test rounds (ADR-0016) or a pack change (2026-12-20T18:59:59Z)
- Adoption mode: standard-iterative. Signal: eight components in src/ beside nine archives (2026-12-20T18:59:59Z)
- Baseline: 572 unit and 69 system tests passed in a clean clone, exit 0. No failures (2026-12-20T19:00:52Z)
- P0 exchange (problem): Q: what gap does row 10 close? / A: each system spec proves one hop. No Playwright run drives one chain from a core-api write to a row in the partner site [source: plan/north-star.md quality bar, discovery] (2026-12-20T19:01:02Z)
- P0 exchange (home): Q: where does the full-flow spec live? / A: a new test-only workspace, end-to-end. It owns no data and runs no service in production, so no service gains a test of another's flow [source: agent, ADR-0009] (2026-12-20T19:01:02Z)
- P0 exchange (registration): Q: how do endpoints get registered? / A: through the portal page in Chromium, one endpoint per auth type: None, Bearer, API key, and Basic. Each points at its own receiver [source: north star, req-405] (2026-12-20T19:01:02Z)
- P0 exchange (events): Q: which writes drive the flow? / A: core-api REST calls that emit all 11 event types, through fake AWS to the dispatcher and the local Svix server [source: ADR-0011, ADR-0013] (2026-12-20T19:01:02Z)
- P0 exchange (reading): Q: how does the run prove the partner sees the data? / A: the site reads the BFF of one receiver in Chromium. It shows 11 rows, one per type, and an order detail [source: north star, req-605] (2026-12-20T19:01:02Z)
- P0 exchange (edge cases): Q: which cross-hop edge cases? / A: an endpoint deleted in the portal gets no later event. A stopped receiver does not delay the others. A rejected write emits no event [source: north star, agent] (2026-12-20T19:01:02Z)
- P0 exchange (Mac guide): Q: how does the guide list every Mac check? / A: a table maps each north-star item to its cloud specs and its Mac check. A unit test fails when a check section is missing from it [source: roadmap row 10] (2026-12-20T19:01:02Z)
- P0 exchange (tracing): Q: does the full-flow spec check traces? / A: no. REQ-805 proves the trace path through a real collector. The full-flow spec runs with tracing off to keep one concern [source: agent] (2026-12-20T19:01:02Z)
- P0 exchange (size): Q: does row 10 fit the 8-point budget? / A: yes, at 7 points over four stories [source: product.yml releaseSize medium] (2026-12-20T19:01:02Z)
- Scope Lock (happy path): a partner registers four endpoints in the portal page. Eleven core-api writes reach all four receivers, and the site shows the 11 events [source: agent] (2026-12-20T19:01:09Z)
- Scope Lock (first-run path): the spec creates its own partner, Svix app, and receivers, and removes them after the run [source: agent] (2026-12-20T19:01:10Z)
- Scope Lock (error path): a deleted endpoint, a stopped receiver, and a rejected write each leave the other paths unchanged [source: agent] (2026-12-20T19:01:10Z)
- Scope Lock (cross-session continuity): every service holds its state in memory. A rerun starts from a fresh partner, and Svix keeps its own history [source: agent, north star limits] (2026-12-20T19:01:10Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-20T19:01:10Z)
- Version: 0.9.0, a minor bump from 0.8.0. end-to-end starts at 0.9.0. No other component changes version (2026-12-20T19:01:10Z)
- P0 exchange (NFR): Q: what target? / A: write to BFF p95 under 5 s over 20 writes [source: agent, req-305 and req-506] (2026-12-20T19:01:15Z)
- Design confirmed: agent (2026-12-20T19:02:38Z)
- Complete: P0 (2026-12-20T19:02:38Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-20T19:02:46Z` |
| End | `2026-12-20T19:11:11Z` |
| Wall clock | `8` |
| Wall clock (s) | `505` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- ADR-0029 puts the full-flow proof in a test-only end-to-end workspace that starts each service as a child process (2026-12-20T19:07:18Z)
- REQ-901 uses twelve writes for 11 types, since ADR-0008 refuses to delete a customer that an order references (2026-12-20T19:07:18Z)
- The plan adds no OpenAPI spec, operational model, SLO file, cost model, or data contract, since the run adds no service, spend, or data (2026-12-20T19:08:30Z)
- The plan runs U1 alone in batch 1, U2 and U3 together in batch 2, and the living docs unit U4 in batch 3 (2026-12-20T19:10:25Z)
- U1 and U2 never share a batch, since both use ports 3800 to 3830 and 4040 (2026-12-20T19:10:25Z)
- Deviation: the full flow needs 12 writes for the 11 types, since ADR-0008 blocks deleting a customer that an order holds. The brief and design now say so (2026-12-20T19:11:01Z)
- Complete: P1 (2026-12-20T19:11:11Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-20T19:11:12Z` |
| End | `2026-12-20T19:31:22Z` |
| Wall clock | `20` |
| Wall clock (s) | `1210` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `4` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U1-full-flow (2026-12-20T19:16:23Z)
- GREEN: U1-full-flow (2026-12-20T19:16:56Z)
- Done: U1-full-flow (code, primary, high, 2026-12-20T19:18:24Z)
- Tests run: REQ-901 and REQ-903: src/end-to-end/tests/system/req-901-full-flow.spec.ts (2026-12-20T19:18:24Z)
- Deviation: REQ-901 child environments also drop E2E_ run secrets, and req-901-full-flow.md says so. (2026-12-20T19:18:24Z)
- Deviation: REQ-901 fake AWS runs in the test process behind a recording front on 4040, which yields each write's event id. (2026-12-20T19:18:24Z)
- Deviation: REQ-903 secret list adds the Svix signing key, bare signing secrets, and the encoded Basic credentials. (2026-12-20T19:18:24Z)
- Measure: REQ-903 flow time p95 64 ms over 80 samples, largest 66 ms. The spec ran 6 passed in 6.0 s. (2026-12-20T19:18:24Z)
- RED: U3-coverage-map (2026-12-20T19:20:22Z)
- RED: U2-edge-cases (2026-12-20T19:21:23Z)
- GREEN: U2-edge-cases (2026-12-20T19:21:39Z)
- GREEN: U3-coverage-map (2026-12-20T19:22:05Z)
- Tests run: REQ-904: src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts, plus the REQ-407, REQ-507, REQ-606, and REQ-806 guide tests. (2026-12-20T19:22:14Z)
- Done: U3-coverage-map (docs, primary, medium, 2026-12-20T19:22:14Z)
- Done: U2-edge-cases (code, primary, high, 2026-12-20T19:22:56Z)
- Tests run: REQ-902: src/end-to-end/tests/system/req-902-edge-cases.spec.ts, src/end-to-end/tests/system/req-901-full-flow.spec.ts (2026-12-20T19:22:56Z)
- Deviation: REQ-902 starts its stack without the partner site, since no edge case reads it. req-902-edge-cases.md says so. (2026-12-20T19:22:56Z)
- Measure: REQ-902 ran 3 passed in 11.3 s. Both specs ran 9 passed in 17.5 s. (2026-12-20T19:22:56Z)
- Refactor: REQ-901 starts its stack through EndToEndStack. Both specs pass, 9 tests in 17.0 s (2026-12-20T19:25:18Z)
- RED: U4-living-docs (2026-12-20T19:25:32Z)
- GREEN: U4-living-docs (2026-12-20T19:28:48Z)
- Done: U4-living-docs (docs, primary, medium, 2026-12-20T19:28:48Z)
- Tests run: full suite: 660 passed, 0 failed. 582 unit and 78 system tests in a clean clone (2026-12-20T19:31:22Z)
- Parallel batches: 3. Batch 2 ran U2 and U3 in parallel. U1 and U4 each ran alone, as the concurrency plan sets (2026-12-20T19:31:22Z)
- Complete: P2 (2026-12-20T19:31:22Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-20T19:31:22Z` |
| End | `2026-12-20T19:42:06Z` |
| Wall clock | `10` |
| Wall clock (s) | `644` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `2` |
| MCP calls | `0` |
| Parallel task batches | `1` |
| Notes | `none` |
- Rework: REQ-901 (U1-full-flow): P3 S-001, S-002, S-007, S-008, and S-011. Children and Chromium get an allowlisted env, and Svix cleanup reports a failure (2026-12-20T19:37:48Z)
- Docs edit pass: a fresh subagent made 18 edits in 6 docs over 2 cycles, and prose-check exit 0 (2026-12-20T19:42:06Z)
- Security review: a subagent found no Critical or High finding. P3 fixed five findings, and backlog 0000046 holds the rest (2026-12-20T19:42:06Z)
- Verification: every criterion verified by execution in Chromium and through the BFFs (2026-12-20T19:42:06Z)
- Tests run: full suite: 660 passed, 0 failed (2026-12-20T19:42:06Z)
- Complete: P3 (2026-12-20T19:42:06Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-20T19:42:15Z` |
| End | `2026-12-20T19:53:45Z` |
| Wall clock | `11` |
| Wall clock (s) | `690` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 1. One P3 rework on REQ-901 for five security findings (2026-12-20T19:42:50Z)
- Complete: P4 (2026-12-20T19:42:50Z)

- P4 closed: 2026-12-20T19:53:45Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `55` |
| Total wall clock (s) | `3347` |
| Total agents spawned | `7` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `7` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 20s (run 50671871653, 2026-12-20T19:54:09Z)
- Merged: PR #12 (2026-12-20T19:53:45Z)
