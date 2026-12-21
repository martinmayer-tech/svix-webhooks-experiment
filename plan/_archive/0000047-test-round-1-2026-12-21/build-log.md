---
title: "Build Log - 0000047-test-round-1"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000047-test-round-1

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000047-test-round-1` |
| Pipeline start | `2026-12-21T03:52:47Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-21T03:52:47Z` |
| End | `2026-12-21T04:03:37Z` |
| Wall clock | `10` |
| Wall clock (s) | `650` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean-clone suite started in the background, output in the scratchpad file baseline-0000047.log (2026-12-21T03:53:00Z)
- Baseline: 582 unit and 78 system tests passed in a clean clone, exit 0. No failures (2026-12-21T03:55:32Z)
- Backlog: 0000031, 0000032, and 0000033 pulled in. Each still reproduces and serves this round (2026-12-21T04:02:35Z)
- Backlog: 0000039 stays for a later round, because it needs a measurement run. The hardening entries stay for later rounds (2026-12-21T04:02:35Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside ten archives (2026-12-21T04:02:35Z)
- P0 exchange (problem): Q: which bugs does round 1 fix? / A: B1 to B7 from the probe, plus 0000031 to 0000033 [source: ADR-0016, discovery] (2026-12-21T04:02:35Z)
- P0 exchange (size): Q: do ten fixes fit the 8-point budget? / A: yes. Nine small fixes and one medium come to about 6.5 points [source: product.yml releaseSize medium] (2026-12-21T04:02:35Z)
- P0 exchange (outbox): Q: how does the outbox stop oversize calls? / A: it splits each batch by entry count and by request bytes, under the 256 KB PutEvents limit [source: AWS limits, agent] (2026-12-21T04:02:35Z)
- P0 exchange (contract): Q: add 413 and 415 to the core-api contract? / A: no. A body that core-api cannot read returns 400 VALIDATION_ERROR, as REQ-003 sets [source: REQ-003] (2026-12-21T04:02:35Z)
- P0 exchange (receiver ids): Q: what happens to a svix-id that breaks the EventId pattern? / A: the receiver answers 400 on receipt and 404 on read [source: receiver contract] (2026-12-21T04:02:35Z)
- P0 exchange (portal URL): Q: raw or normalised URL? / A: the portal refuses whitespace, control characters, backslashes, and a user part, then stores the normalised href [source: REQ-404] (2026-12-21T04:02:35Z)
- P0 exchange (uppercase ids): Q: lowercase at the boundary, or narrow the contract? / A: lowercase each id at the route boundary, so the contract stays as it is [source: 0000031, good practice] (2026-12-21T04:02:35Z)
- Scope Lock (happy path): each fixed request now gets the status its contract names, and every write still publishes its event [source: agent] (2026-12-21T04:02:35Z)
- Scope Lock (first-run path): no setting changes. Each service starts as it does today [source: agent] (2026-12-21T04:02:35Z)
- Scope Lock (error path): ten orders of 100 lines all publish, and each bad input gets a 4xx with a named field [source: agent] (2026-12-21T04:02:35Z)
- Scope Lock (cross-session continuity): every service keeps its state in memory, as before. No stored data changes shape [source: agent] (2026-12-21T04:02:36Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-21T04:02:36Z)
- Version: 0.10.0, a minor bump from 0.9.0. core-api and the four partner services move to 0.10.0 (2026-12-21T04:02:36Z)
- Design confirmed: agent (2026-12-21T04:03:37Z)
- Complete: P0 (2026-12-21T04:03:37Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-21T04:03:38Z` |
| End | `2026-12-21T04:17:06Z` |
| Wall clock | `13` |
| Wall clock (s) | `808` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Decision: ADR-0030 proposed. core-api lowercases ids at the boundary and maps 413 and 415 to 400. One ADR holds both choices (2026-12-21T04:15:21Z)
- Decision: ADR-0031 proposed. The receiver checks svix-id after the signature, and the BFF copies the receiver cursor rule (2026-12-21T04:15:21Z)
- Conditional artefacts: openapi-spec.yaml for the two core-api limits, and migration proposal M-004 for the Money cap. No operational model, SLO, or cost model applies (2026-12-21T04:15:21Z)
- Deviation: REQ-1103 also refuses text with no // after the scheme. The design list missed https:hooks.example, which brief AC-4 needs (2026-12-21T04:15:21Z)
- Deviation: the REQ-1101 id hook also covers the query id filters, per backlog entry 0000031 (2026-12-21T04:15:21Z)
- Deviation: the core-api contract version moves from 0.2.0 to 0.10.0 with the two limits (2026-12-21T04:15:21Z)
- Test impact: U5 updates test-req-505-bff-views line 527, whose cursor breaks the new rule. No other test needs an edit (2026-12-21T04:15:21Z)
- Units: batch 1 holds U1, U3, U4, U5, and U6. Batch 2 holds U2. Batch 3 holds U7 living docs (2026-12-21T04:15:21Z)
- Complete: P1 (2026-12-21T04:17:06Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-21T04:17:13Z` |
| End | `2026-12-21T04:32:37Z` |
| Wall clock | `15` |
| Wall clock (s) | `924` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `7` |
| MCP calls | `0` |
| Parallel task batches | `3` |
| Notes | `none` |
- RED: U6-site-errors (2026-12-21T04:18:20Z)
- RED: U4-receiver-ids (2026-12-21T04:18:30Z)
- RED: U3-portal-url (2026-12-21T04:18:32Z)
- GREEN: U6-site-errors (2026-12-21T04:18:40Z)
- Tests run: REQ-1105: src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts, src/partner-site/tests/unit (2026-12-21T04:18:41Z)
- Done: U6-site-errors (code, primary, high, 2026-12-21T04:18:48Z)
- RED: U5-bff-cursor (2026-12-21T04:18:59Z)
- GREEN: U4-receiver-ids (2026-12-21T04:19:10Z)
- Tests run: REQ-1104 (U4): src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts, receiver unit suite 124 passed (2026-12-21T04:19:10Z)
- Deviation: U4 raises Fastify maxParamLength to 1024. The default 100 gave 414 for long path ids, so AC-2 failed before the fix. (2026-12-21T04:19:14Z)
- Done: U4-receiver-ids (code, primary, high, 2026-12-21T04:19:14Z)
- RED: U1-core-api-edges (2026-12-21T04:19:24Z)
- GREEN: U5-bff-cursor (2026-12-21T04:19:24Z)
- Tests run: REQ-1104 (U5): partner-bff test-req-1104-receiver-bff-ids, test-req-505-bff-views, 86 passed (2026-12-21T04:19:24Z)
- Done: U5-bff-cursor (code, primary, high, 2026-12-21T04:19:30Z)
- GREEN: U3-portal-url (2026-12-21T04:19:32Z)
- Tests run: REQ-1103: src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts (2026-12-21T04:19:32Z)
- Done: U3-portal-url (code, primary, high, 2026-12-21T04:19:36Z)
- GREEN: U1-core-api-edges (2026-12-21T04:20:42Z)
- Tests run: REQ-1101: test-req-1101-core-api-request-edges.test.ts, req-1101-core-api-request-edges.spec.ts (2026-12-21T04:20:42Z)
- Done: U1-core-api-edges (code, primary, high, 2026-12-21T04:20:48Z)
- RED: U2-outbox-size (2026-12-21T04:22:28Z)
- GREEN: U2-outbox-size (2026-12-21T04:22:48Z)
- Tests run: REQ-1102: src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts (2026-12-21T04:23:42Z)
- Done: U2-outbox-size (code, primary, high, 2026-12-21T04:23:42Z)
- RED: U7-living-docs (2026-12-21T04:24:42Z)
- GREEN: U7-living-docs (2026-12-21T04:29:52Z)
- Tests run: U7: docs-check ship and check pass (2026-12-21T04:29:52Z)
- Deviation: U7 also edits docs/architecture-overview.md, which the Writes column missed. docs-check ship needs it, and its check order and batch label were stale (2026-12-21T04:29:52Z)
- Deviation: U7 sets partner-site e2e to 14 in component.yml, to match its 14 system tests. src/README.md needs no change (2026-12-21T04:29:52Z)
- Done: U7-living-docs (docs, primary, medium, 2026-12-21T04:29:52Z)
- Tests run: full suite: 723 passed, 0 failed (2026-12-21T04:32:37Z)
- Complete: P2 (2026-12-21T04:32:37Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-21T04:32:44Z` |
| End | `2026-12-21T04:52:50Z` |
| Wall clock | `20` |
| Wall clock (s) | `1206` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `3` |
| MCP calls | `0` |
| Parallel task batches | `2` |
| Notes | `none` |
- Rework: REQ-1105 (U6-site-errors): a broken percent code now gets the site 404 through frameworkErrors (2026-12-21T04:40:23Z)
- Rework: REQ-1101 (U1-core-api-edges): frameworkErrors now maps a bad URL and a 414 to 400 VALIDATION_ERROR (2026-12-21T04:41:37Z)
- Rework: REQ-1104 (U4-receiver-ids): routerOptions now carries maxParamLength, so FSTDEP022 no longer fires (2026-12-21T04:42:19Z)
- Rework: REQ-1104 (U5-bff-cursor): the BFF raises maxParamLength to 1024, so a 128-character id reaches the receiver (S-006) (2026-12-21T04:42:53Z)
- Rework: REQ-1103 (U3-portal-url): the portal checks the parsed href against the 2048 cap (S-001) (2026-12-21T04:43:26Z)
- Deviation: REQ-1101 core-api also maps a 414 router error to 400 VALIDATION_ERROR, as ADR-0030 now records (2026-12-21T04:44:41Z)
- Rework: REQ-1104 (U4-receiver-ids): the REQ-506 receipt test signed and stamped with two clock reads. One read now serves both (2026-12-21T04:49:33Z)
- Docs edit pass: a fresh subagent made 4 edits in 3 docs over 2 cycles, and prose-check exit 0 (2026-12-21T04:52:50Z)
- Security review: a subagent found no Critical, High, or Medium finding. P3 fixed S-001 and S-006, and backlog 0000052 holds the rest (2026-12-21T04:52:50Z)
- Verification: every criterion verified by execution through the P0 probe scripts (2026-12-21T04:52:50Z)
- Tests run: full suite: 730 passed, 0 failed (2026-12-21T04:52:50Z)
- Complete: P3 (2026-12-21T04:52:50Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-21T04:52:57Z` |
| End | `2026-12-21T04:58:02Z` |
| Wall clock | `5` |
| Wall clock (s) | `305` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 2. One P3 rework on 4 requirements for 2 gaps and 2 findings, then one clock race fix (2026-12-21T04:53:13Z)
- Complete: P4 (2026-12-21T04:53:13Z)

- P4 closed: 2026-12-21T04:58:02Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `65` |
| Total wall clock (s) | `3915` |
| Total agents spawned | `12` |
| Total MCP calls | `0` |
| Phases using parallelism | `2` |
| Primary tier agent calls | `12` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `2` |
| Phases skipped | `none` |
- CI duration: 27s (run 50731296705, 2026-12-21T04:58:33Z)
- Merged: PR #13 (2026-12-21T04:58:02Z)
