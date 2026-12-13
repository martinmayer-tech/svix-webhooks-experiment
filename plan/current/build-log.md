---
title: "Build Log - 0000023-partner-receiver-bff-site"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000023-partner-receiver-bff-site

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000023-partner-receiver-bff-site` |
| Pipeline start | `2026-12-13T03:20:05Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-13T03:20:05Z` |
| End | `pending` |
| Wall clock | `pending` |
| Wall clock (s) | `pending` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Baseline: clean clone suite started on 8b6018b, output at the session scratchpad baseline.log, against Svix server v1.105.0 in Docker (2026-12-13T03:20:55Z)
- Backlog: 0000013 pulled in. Its verified receiver with a 401 on a bad signature and a repeat check serves row 6 (2026-12-13T03:21:15Z)
- Backlog: 0000011 left. A typed core-api client is not part of row 6. The test rounds after row 8 weigh it (ADR-0016) (2026-12-13T03:21:15Z)
- Backlog: 0000015 left for row 7. 0000017 left for row 8 (2026-12-13T03:21:15Z)
- Backlog: 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, and 0000040 left for the test rounds (ADR-0016) (2026-12-13T03:21:15Z)
- Backlog: 0000030 and 0000038 left. Both need a pack change (2026-12-13T03:21:15Z)
- Backlog review: the 5 entries older than 5 days still apply, so each one stays (2026-12-13T03:21:15Z)
- Baseline: the suite passed on 8b6018b with exit 0. The runner prints Vitest and Playwright totals, so the agent wrote the file by hand (2026-12-13T03:22:01Z)
