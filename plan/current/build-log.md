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
| End | `pending` |
| Wall clock | `pending` |
| Wall clock (s) | `pending` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: REQ-2901 5 cases fail, the dispatcher deletes a refused event (2026-12-31T15:05:07Z)
- GREEN: REQ-2901 refused events stay on the queue (2026-12-31T15:06:05Z)
- RED: REQ-2902 the sender takes each 409 as sent (2026-12-31T15:07:44Z)
- GREEN: REQ-2902 the sender checks each 409 and sends a forgotten message again (2026-12-31T15:08:57Z)
- Trial drill on the changed dispatcher: 124 of 124 accepted writes reached all 1,000 partners, and 42 messages went out again (2026-12-31T15:12:45Z)
- RED: REQ-2903 the template has no archive, and the guide has no replay (2026-12-31T15:14:00Z)
- Finding: after Valkey comes back empty, Svix v1.105.0 logs NOGROUP and sends nothing until it starts again. Its health check stays good. The design gains an alarm and a start of the hub task (2026-12-31T15:26:47Z)
- GREEN: REQ-2903 the archive, the alarm, and the replay steps work against the stand-ins (2026-12-31T15:29:53Z)
