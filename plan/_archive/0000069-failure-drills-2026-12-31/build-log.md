---
title: "Build Log - 0000069-failure-drills"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000069-failure-drills

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000069-failure-drills` |
| Pipeline start | `2026-12-31T14:34:39Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `fast` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-31T14:34:39Z` |
| End | `2026-12-31T15:03:29Z` |
| Wall clock | `28` |
| Wall clock (s) | `1730` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: exit 0 in a clean clone, 1,745 unit and 151 system tests (2026-12-31T15:03:07Z)
- Adoption mode: standard-iterative (eleven components in src/ beside the archives) (2026-12-31T15:03:07Z)
- Version: 0.28.0, a minor bump from 0.27.0 (2026-12-31T15:03:07Z)
- Backlog: all six entries stay (2026-12-31T15:03:07Z)
- P0 exchange (proof): Q: does a stop lose events today? / A: yes, a trial drill lost 46 of 143 events [source: a trial with the real containers] (2026-12-31T15:03:07Z)
- P0 exchange (409): Q: does a 409 prove a delivery? / A: no, Svix can store a message and never queue it [source: a probe of Svix v1.105.0] (2026-12-31T15:03:07Z)
- P0 exchange (refused events): Q: a queue of its own or the dead-letter queue? / A: the dead-letter queue, because its alarm and its redrive steps exist [source: agent] (2026-12-31T15:03:07Z)
- P0 exchange (queue store): Q: a second node or a replay? / A: an archive on the bus with a replay, because it also covers any later fault behind the bus [source: agent] (2026-12-31T15:03:07Z)
- P0 exchange (NFR): Q: how to measure no loss? / A: count each accepted write at each of 1,000 partners [source: roadmap row 29] (2026-12-31T15:03:07Z)
- Design confirmed: agent (2026-12-31T15:03:07Z)
- Scope Lock (happy path): a service stops and starts, and each partner gets each event [source: agent] (2026-12-31T15:03:07Z)
- Scope Lock (first run): the deploy creates the archive with the bus [source: agent] (2026-12-31T15:03:07Z)
- Scope Lock (error path): the queue store loses its content, and the operator replays the archive [source: agent] (2026-12-31T15:03:07Z)
- Scope Lock (cross-session continuity): the archive and the dead-letter queue keep events for 14 days [source: agent] (2026-12-31T15:03:07Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-31T15:03:07Z)
- Run speed: fast (2026-12-31T15:03:07Z)
- Complete: P0 (2026-12-31T15:03:29Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-31T15:03:29Z` |
| End | `2026-12-31T15:04:05Z` |
| Wall clock | `0` |
| Wall clock (s) | `36` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-31T15:04:05Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-31T15:04:05Z` |
| End | `2026-12-31T16:19:22Z` |
| Wall clock | `75` |
| Wall clock (s) | `4517` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-kept-events (five REQ-2901 cases fail, the dispatcher deletes a refused event) (2026-12-31T15:05:07Z)
- GREEN: U1-kept-events (2026-12-31T15:06:05Z)
- RED: U2-repair (the sender takes each 409 as sent) (2026-12-31T15:07:44Z)
- GREEN: U2-repair (2026-12-31T15:08:57Z)
- Trial drill on the changed dispatcher: 124 of 124 accepted writes reached all 1,000 partners, and 42 messages went out again (2026-12-31T15:12:45Z)
- RED: U3-archive (the template has no archive, and the guide has no replay) (2026-12-31T15:14:00Z)
- Finding: after Valkey comes back empty, Svix v1.105.0 logs NOGROUP and sends nothing until it starts again. Its health check stays good. The design gains an alarm and a start of the hub task (2026-12-31T15:26:47Z)
- GREEN: U3-archive (2026-12-31T15:29:53Z)
- Capacity with the hub task at 0.5 vCPU: about 280 deliveries a second. 1,000 partners at one event every 4 s gave p95 3.9 s. With 4 cores: about 1,230 a second (2026-12-31T15:47:30Z)
- Drill with the hub task at 0.5 vCPU and 300 partners: 149 of 149 accepted writes reached every partner, with 11 repeats (2026-12-31T15:52:33Z)
- RED: U2-repair (four REQ-2902 cases fail, a slow Svix gets up to 19 resends of one event) (2026-12-31T15:52:33Z)
- GREEN: U2-repair (2026-12-31T15:53:40Z)
- Rework: a fresh reviewer found 9 points, and the agent took all of them. The largest: a slow Svix got up to 19 resends of one event (2026-12-31T15:53:41Z)
- Finding: Svix opened up to 100 database connections under load. ADR-0070 limits it to 50, with the same capacity (2026-12-31T16:18:08Z)
- RED: U4-drill (the replay drill fails, PostgreSQL has no free connection) (2026-12-31T16:18:08Z)
- GREEN: U4-drill (2026-12-31T16:18:09Z)
- RED: U5-docs (the docs check finds six breaches) (2026-12-31T16:19:21Z)
- GREEN: U5-docs (2026-12-31T16:19:21Z)
- Tests run: REQ-2901: 5 unit tests, 1 system test (2026-12-31T16:19:21Z)
- Done: U1-kept-events (code, inline, none) (2026-12-31T16:19:21Z)
- Tests run: REQ-2902: 19 unit tests, 1 system test at 1,000 partners (2026-12-31T16:19:21Z)
- Done: U2-repair (code, inline, none) (2026-12-31T16:19:21Z)
- Tests run: REQ-2903: 3 unit tests, 1 system test (2026-12-31T16:19:21Z)
- Done: U3-archive (code, inline, none) (2026-12-31T16:19:21Z)
- Tests run: REQ-2904: 2 unit tests, 1 system test (2026-12-31T16:19:21Z)
- Done: U4-drill (code, inline, none) (2026-12-31T16:19:21Z)
- Tests run: all unit tests of both components and the hosting drills (2026-12-31T16:19:21Z)
- Done: U5-docs (docs, inline, none) (2026-12-31T16:19:21Z)
- Complete: P2 (2026-12-31T16:19:22Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-31T16:19:22Z` |
| End | `2026-12-31T16:40:10Z` |
| Wall clock | `20` |
| Wall clock (s) | `1248` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Tests run: clean clone, 1,770 unit and 153 system tests (2026-12-31T16:39:50Z)
- Docs edit pass: 10 points. The agent applied nine, and changed the wording of one (2026-12-31T16:39:50Z)
- Complete: P3 (2026-12-31T16:40:10Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-31T16:40:10Z` |
| End | `2026-12-31T17:40:42Z` |
| Wall clock | `60` |
| Wall clock (s) | `3632` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Self-corrections: 4 (2026-12-31T16:40:10Z)
- Complete: P4 (2026-12-31T16:40:10Z)
- Correction: the agent put the RED and GREEN lines into the unit form in P4. It added the U4 and U5 lines then, with the times of the nearest log lines (2026-12-31T16:40:40Z)

- P4 closed: 2026-12-31T17:40:42Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `186` |
| Total wall clock (s) | `11163` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `4` |
| Phases skipped | `none` |
- CI duration: 37s (run 53007527758, 2026-12-31T17:40:54Z)
- Merged: PR #33 (2026-12-31T17:40:42Z)
