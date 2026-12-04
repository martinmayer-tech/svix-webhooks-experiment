---
title: "Postmortem: 2026-12-04 - Telemetry shutdown rework"
summary: "A blameless record of why a failure got through earlier phases, and the actions that close the gap."
status: "closed"
---
# Postmortem: 2026-12-04 - Telemetry shutdown rework

> Path: `plan/postmortems/{date}-{slug}.md`. Written by `ravintio-postmortem`.
> Blameless: a cause names a gap in a process, check, standard, or tool. Never name a person or an agent.
> Copy no credential from a log. Name the file and the line instead.

**Trigger:** P2 self-correction
**Feature:** 0000002-platform-skeleton
**Date:** 2026-12-04

## Summary

The first REQ-004 implementation failed two of its own unit tests. `shutdown()` rejected when no collector listened, and one test left a global tracer provider behind for the next test. The tests caught both before any commit, so nothing shipped with the fault.

## Timeline

| Time | Event | Evidence |
|------|-------|----------|
| 2026-12-04T04:55:27Z | REQ-004 tests written and RED | `plan/current/build-log.md`, line `RED: U4-telemetry` |
| 2026-12-04T04:55:39Z | First implementation run: 2 of 9 tests fail with ECONNREFUSED and a recording span | `src/platform-telemetry/tests/tracing.test.ts` |
| 2026-12-04T04:55:59Z | Fix: shutdown catches the error and passes it to `onShutdownError`. Tests call `trace.disable()` after each case | commit 7459af7 |
| 2026-12-04T04:56:35Z | REQ-004 GREEN | `plan/current/build-log.md`, line `GREEN: U4-telemetry` |

First missed chance to catch it: P1, when REQ-004 named the shutdown outcome. The plan recorded no check of how the OpenTelemetry SDK reports export errors.

## 5 whys

1. Why did the first implementation fail? `NodeSDK.shutdown()` rejects when its final export fails, and the code passed that rejection through.
2. Why did the code pass it through? The implementation followed the SDK type signature, which does not say that shutdown rejects on export failure.
3. Why was the behaviour unknown before coding? The plan set the outcome in REQ-004 AC-3 but did not record the library error behaviour behind it.
4. Why did the test leak global state? OpenTelemetry keeps its global provider after shutdown, and no component doc said so.
5. Why was no doc there? This is the first component that uses OpenTelemetry, so the repo held no quirks record for it.

**Gap:** the repo held no component quirks record for OpenTelemetry error and global-state behaviour.

## Actions

| Type | Action | Status | Owner | Lives in | Verified by | Ref |
|------|--------|--------|-------|----------|-------------|-----|
| corrective | Catch shutdown errors, report them through `onShutdownError`, and reset the global provider after each tracing test | done | platform-telemetry | `src/platform-telemetry/src/tracing.ts` | `tracing.test.ts` | 7459af7 |
| preventive | Record the SDK shutdown and global-provider behaviour in the component quirks, which later steps read before they change telemetry | done | platform-telemetry | `src/platform-telemetry/docs/quirks.md` | P2 docs review of later steps | d92a158 |
| detective | none, because the RED-to-GREEN unit test loop found both faults before the first commit | none | none | none | none | none |
