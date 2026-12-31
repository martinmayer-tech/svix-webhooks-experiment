---
title: "Build Log - 0000063-partner-data-isolation"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000063-partner-data-isolation

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000063-partner-data-isolation` |
| Pipeline start | `2026-12-31T06:37:54Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-31T06:37:54Z` |
| End | `2026-12-31T06:39:32Z` |
| Wall clock | `1` |
| Wall clock (s) | `98` |
| Model tier | primary |
| Skills loaded | ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Backlog: no entry pulled in. None covers this gap (2026-12-31T06:39:31Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-31T06:39:31Z)
- P0 exchange (problem): Q: what gap does row 22 close? / A: every partner gets every customer and order event, and every key reads every record [source: roadmap row 22, ADR-0014, ADR-0005] (2026-12-31T06:39:31Z)
- P0 exchange (owner): Q: which records have an owner? / A: customers and orders. The catalogue stays shared [source: north star, agent] (2026-12-31T06:39:31Z)
- P0 exchange (doubt): Q: what happens to an event with no known owner? / A: nobody gets it, and the log says so [source: agent, good practice] (2026-12-31T06:39:31Z)
- P0 exchange (NFR): Q: what targets? / A: zero foreign events, and one Svix message for each owned event [source: agent] (2026-12-31T06:39:31Z)
- Scope Lock (happy path): a partner creates an order with its key and its endpoint gets the event [source: agent] (2026-12-31T06:39:31Z)
- Scope Lock (first-run path): an operator onboards a partner, adds its key, and starts core-api [source: agent] (2026-12-31T06:39:31Z)
- Scope Lock (error path): a partner reads a foreign order and gets 404 [source: agent] (2026-12-31T06:39:31Z)
- Scope Lock (cross-session continuity): an unsent event names its partner after a restart [source: agent] (2026-12-31T06:39:32Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-31T06:39:32Z)
- Version: 0.21.0, a minor bump from 0.20.0 (2026-12-31T06:39:32Z)
- Design confirmed: agent (2026-12-31T06:39:32Z)
- Complete: P0 (2026-12-31T06:39:32Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-31T06:39:32Z` |
| End | `2026-12-31T06:39:39Z` |
| Wall clock | `0` |
| Wall clock (s) | `7` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-31T06:39:39Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-31T06:39:39Z` |
| End | `2026-12-31T06:57:01Z` |
| Wall clock | `17` |
| Wall clock (s) | `1042` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-owned-records (2026-12-31T06:39:40Z)
- GREEN: U1-owned-records (2026-12-31T06:43:14Z)
- Done: U1-owned-records (code, inline, none, 2026-12-31T06:43:14Z)
- Tests run: REQ-2201, REQ-2204: the unit suites of six components (2026-12-31T06:43:14Z)
- RED: U2-partner-keys (2026-12-31T06:43:14Z)
- GREEN: U2-partner-keys (2026-12-31T06:44:23Z)
- Done: U2-partner-keys (code, inline, none, 2026-12-31T06:44:23Z)
- Tests run: REQ-2202, REQ-2203: the unit suite of core-api (2026-12-31T06:44:23Z)
- RED: U3-routed-dispatch (2026-12-31T06:44:26Z)
- GREEN: U3-routed-dispatch (2026-12-31T06:46:44Z)
- Done: U3-routed-dispatch (code, inline, none, 2026-12-31T06:46:44Z)
- Tests run: REQ-2205, REQ-2206: the dispatcher unit suite and five system specs on real Svix (2026-12-31T06:46:44Z)
- RED: U4-living-docs (2026-12-31T06:46:47Z)
- Note: the agent wrote the M-006 migration proposal after the U1 code, not before it. The change is additive, and ADR-0053 already held the decision. (2026-12-31T06:48:22Z)
- Rework: REQ-2202 (U2-partner-keys): the security review found that one partner could fill the shared memory and outbox (2026-12-31T06:53:46Z)
- Rework: REQ-2203 (U2-partner-keys): the review found bad key entries that started with no error (2026-12-31T06:53:46Z)
- Rework: REQ-2204 (U1-owned-records): the review found that an envelope could name another partner than its record (2026-12-31T06:53:46Z)
- Tests run: REQ-2202, REQ-2203, REQ-2204: the unit suites of api-events, core-api, webhook-dispatcher, and partner-receiver (2026-12-31T06:53:46Z)
- GREEN: U4-living-docs (2026-12-31T06:53:46Z)
- Done: U4-living-docs (docs, inline, none, 2026-12-31T06:53:46Z)
- Tests run: full suite: 1,575 passed, 0 failed (2026-12-31T06:57:01Z)
- Complete: P2 (2026-12-31T06:57:01Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-31T06:57:01Z` |
| End | `2026-12-31T06:57:01Z` |
| Wall clock | `0` |
| Wall clock (s) | `0` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P3 (2026-12-31T06:57:01Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-31T06:57:01Z` |
| End | `2026-12-31T07:01:43Z` |
| Wall clock | `4` |
| Wall clock (s) | `282` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P4 (2026-12-31T06:57:01Z)

- P4 closed: 2026-12-31T07:01:43Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `23` |
| Total wall clock (s) | `1429` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `1` |
| Phases skipped | `none` |
- CI duration: 250s (run 52919614083, 2026-12-31T07:02:01Z)
- Merged: PR #26 (2026-12-31T07:01:43Z)
