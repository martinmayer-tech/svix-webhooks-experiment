---
title: "Backlog Entry: 0000038 - The P2 start check counts out-of-phase pack update commits"
summary: "build-log-check check 10 treats a commit that only touches ravintio-north-star/ or .claude/ as a P2 artifact."
status: "open"
priority: "low"
theme: "pack"
---
# Backlog Entry: 0000038 - The P2 start check counts out-of-phase pack update commits

**Source feature:** 0000020-eventbridge-api-events
**Source phase:** P3
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-08

---

## Problem

Check 10 of `ravintio-north-star/scripts/build-log-check.mjs` takes P2 artifacts as any path outside `plan/` and `docs/`. The human asked for a pack update during P1 of 0000020. Commit 1806eef touched only `ravintio-north-star/` and `.claude/`. The check now reports that P2 started 15 hours after its first artifact commit. P2 in fact started at 2026-12-08T20:47:20Z.

## Suggested Action

Exclude `ravintio-north-star/`, `.claude/`, and other pack paths from the P2 path set in check 10. Or skip commits whose subject has no feature id prefix.

## Observable condition

Run a pack update between P0 and P2, then run `build-log-check.mjs`. It reports no P2 start finding.

## Why Deferred

The defect sits in the pack, which North Star owns upstream. The P2 start time in the build log is correct, so the run keeps it.
