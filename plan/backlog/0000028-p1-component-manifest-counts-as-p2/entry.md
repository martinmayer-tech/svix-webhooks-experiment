---
title: "Backlog Entry: 0000028 - P1 component manifest counts as a P2 artifact"
summary: "build-log-check reads the P1 component manifest commit as the first P2 artifact."
status: "open"
priority: "medium"
theme: "pack"
---
# Backlog Entry: 0000028 - P1 component manifest counts as a P2 artifact

**Source feature:** 0000018-walking-skeleton
**Source phase:** P2
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-07

---

## Problem

The plan skill writes `src/{component-id}/component.yml` and `docs/data-contract.md` in P1. `build-log-check.mjs` check 12 counts every path outside `plan/` and `docs/` as a P2 artifact. So it reports that the P2 `Start` is later than the first P2 artifact commit, which is the P1 manifest commit.

## Suggested Action

Leave `src/*/component.yml` and `src/*/docs/` out of the P2 paths in check 12, or count them as P1 paths.

## Observable condition

A run that writes the component manifest in P1 passes check 12 with a true P2 `Start`.

## Why Deferred

The fix is a pack change, outside the scope of roadmap row 1.
