---
title: "Build Log - 0000059-tls"
summary: "Working record of the pipeline run, maintained by the orchestrator."
---
# Build Log - 0000059-tls

> Created at discovery (P0). Appended by the orchestrator at each phase boundary. Survives session changes.

## Header

| Field | Value |
|-------|-------|
| Feature ID | `0000059-tls` |
| Pipeline start | `2026-12-27T21:53:27Z` |
| Tool | `claude-code` |
| Primary model | `primary tier` |
| Cheaper model | `cheaper tier` |
| Run speed | `standard` |

---

## Phase Log

### P0: Discovery

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:53:27Z` |
| End | `2026-12-27T21:55:43Z` |
| Wall clock | `2` |
| Wall clock (s) | `136` |
| Model tier | primary |
| Skills loaded | ravintio-north-star, ravintio-orchestrator |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Backlog: 0000040 S-001, 0000042 S-002 and S-008, and 0000054 S-008 pulled in. Every other entry stays for a later row or a pack change (2026-12-27T21:55:43Z)
- Adoption mode: standard-iterative. Signal: nine components in src/ beside the archives (2026-12-27T21:55:43Z)
- P0 exchange (problem): Q: what gap does row 18 close? / A: tokens and events cross the network in clear text once a service listens beyond loopback [source: roadmap row 18, 0000042 S-002] (2026-12-27T21:55:43Z)
- P0 exchange (where): Q: TLS in each service, or a proxy in front? / A: in each service. ADR-0047 weighs both [source: agent, roadmap row 18] (2026-12-27T21:55:43Z)
- P0 exchange (escape): Q: may a setting turn the start check off? / A: no. A proxy on another host would still get clear text [source: agent] (2026-12-27T21:55:43Z)
- P0 exchange (renewal): Q: does a renewal need a restart? / A: no. A restart empties the receiver store, so SIGHUP reloads the files [source: ADR-0021] (2026-12-27T21:55:43Z)
- P0 exchange (NFR): Q: what targets? / A: TLS 1.2 or later, and the ADR-0041 stop times [source: discovery probe] (2026-12-27T21:55:43Z)
- Scope Lock (happy path): an operator sets two files, and the service serves HTTPS on any address [source: agent] (2026-12-27T21:55:43Z)
- Scope Lock (first-run path): HOST=0.0.0.0 alone stops the start and names both settings [source: agent] (2026-12-27T21:55:43Z)
- Scope Lock (error path): an expired certificate or a wrong key stops the start [source: agent] (2026-12-27T21:55:43Z)
- Scope Lock (cross-session continuity): SIGHUP loads renewed files, and the receiver keeps its events [source: agent] (2026-12-27T21:55:43Z)
- Scope Lock complete. All four scenario paths captured. (2026-12-27T21:55:43Z)
- Version: 0.17.0, a minor bump from 0.16.0 (2026-12-27T21:55:43Z)
- Design confirmed: agent (2026-12-27T21:55:43Z)
- Complete: P0 (2026-12-27T21:55:43Z)

### P1: Plan

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:56:42Z` |
| End | `2026-12-27T21:57:03Z` |
| Wall clock | `0` |
| Wall clock (s) | `21` |
| Model tier | primary |
| Skills loaded | ravintio-plan |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P1 (2026-12-27T21:57:03Z)

### P2: Implement

| Field | Value |
|-------|-------|
| Start | `2026-12-27T21:57:04Z` |
| End | `2026-12-27T22:15:44Z` |
| Wall clock | `18` |
| Wall clock (s) | `1120` |
| Model tier | primary |
| Skills loaded | ravintio-implement |
| Agents spawned | `1` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- RED: U1-tls-in-services (2026-12-27T21:57:04Z)
- GREEN: U1-tls-in-services (2026-12-27T22:01:06Z)
- Done: U1-tls-in-services (code, inline, none, 2026-12-27T22:01:06Z)
- Tests run: REQ-1801, REQ-1802: test-req-1801-start-check.test.ts in six services, and src/core-api/tests/unit/test-req-1802-https-service.test.ts. The silent-socket test failed on the old stop rule (2026-12-27T22:01:06Z)
- Baseline: 1,287 unit and 91 system tests passed in a clean clone, exit 0 (2026-12-27T22:01:06Z)
- RED: U2-outbound-check (2026-12-27T22:01:06Z)
- GREEN: U2-outbound-check (2026-12-27T22:02:32Z)
- Done: U2-outbound-check (code, inline, none, 2026-12-27T22:02:32Z)
- Tests run: REQ-1803: test-req-1803-outbound-check.test.ts in partner-bff, partner-portal, webhook-dispatcher, and partner-site (2026-12-27T22:02:32Z)
- RED: U3-tls-flow (2026-12-27T22:02:32Z)
- GREEN: U3-tls-flow (2026-12-27T22:03:31Z)
- Done: U3-tls-flow (code, inline, none, 2026-12-27T22:03:31Z)
- Tests run: REQ-1804: src/partner-site/tests/system/req-1804-tls-flow.spec.ts (2026-12-27T22:03:31Z)
- RED: U4-living-docs (2026-12-27T22:03:32Z)
- GREEN: U4-living-docs (2026-12-27T22:07:06Z)
- Done: U4-living-docs (docs, inline, none, 2026-12-27T22:07:06Z)
- Live check: the receiver check of docs/mac-run-guide.md ran on Linux with Svix v1.105.0 in Docker. Svix delivered to https://host.docker.internal:3300 with a verified certificate (2026-12-27T22:07:06Z)
- Rework: REQ-1803 (U2-outbound-check): the security review found Svix redirects and AWS URLs in clear text (2026-12-27T22:12:00Z)
- Rework: REQ-1802 (U1-tls-in-services): the security review found that an early SIGHUP ended the service (2026-12-27T22:12:00Z)
- Tests run: full suite: 1411 passed, 0 failed (2026-12-27T22:15:44Z)
- Complete: P2 (2026-12-27T22:15:44Z)

### P3: Validate and Accept

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:15:44Z` |
| End | `2026-12-27T22:15:44Z` |
| Wall clock | `0` |
| Wall clock (s) | `0` |
| Model tier | primary |
| Skills loaded | ravintio-validate-and-accept |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P3 (2026-12-27T22:15:44Z)

### P4: Ship

| Field | Value |
|-------|-------|
| Start | `2026-12-27T22:15:44Z` |
| End | `2026-12-27T22:20:19Z` |
| Wall clock | `4` |
| Wall clock (s) | `275` |
| Model tier | primary |
| Skills loaded | ravintio-ship |
| Agents spawned | `0` |
| MCP calls | `0` |
| Parallel task batches | `0` |
| Notes | `none` |
- Complete: P4 (2026-12-27T22:15:44Z)

- P4 closed: 2026-12-27T22:20:19Z
---

## Summary

| Metric | Value |
|--------|-------|
| Total phases completed | `5` |
| Total wall clock | `26` |
| Total wall clock (s) | `1612` |
| Total agents spawned | `1` |
| Total MCP calls | `0` |
| Phases using parallelism | `0` |
| Primary tier agent calls | `1` |
| Cheaper tier agent calls | `0` |
| Self-corrections | `0` |
| Phases skipped | `none` |
- CI duration: 25s (run 52179825771, 2026-12-27T22:20:43Z)
- Merged: PR #21 (2026-12-27T22:20:19Z)
