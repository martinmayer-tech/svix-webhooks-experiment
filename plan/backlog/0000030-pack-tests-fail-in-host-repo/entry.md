---
title: "Backlog Entry: 0000030 - pack-tests fails in a host repo"
summary: "The pack-tests CI job runs pack self-tests that expect the pack repo's own files."
status: "open"
priority: "high"
theme: "pack"
---
# Backlog Entry: 0000030 - pack-tests fails in a host repo

**Source feature:** 0000018-walking-skeleton
**Source phase:** P4
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-08

---

## Problem

The `pack-tests` job in `.github/workflows/ravintio.yml` runs `node --test ravintio-north-star/tests/*.test.mjs`. 4 tests fail in this repo:

- `req-001-deleted-branch-reset` reads the pack's own `docs/adr/0008-session-branches.md`.
- `req-009-pack-tests` expects `product.yml` `baselineCommand` to run the pack suite.
- `req-001-response-cut` expects the baseline command to contain `--test-reporter=tap`.
- `req-008-rename` finds the old pack folder name in `plan/feature-structure.md` and `plan/state/prose-baseline.json`.

The human accepted the red check to merge PR 3.

On 2026-12-08, at PR 4, the human gave a standing approval. The agent merges a feature PR while `pack-tests` fails only on these 4 tests. Any other failing test stops the merge. The approval ends when North Star fixes the job and the human updates the pack.

## Suggested Action

North Star skips repo-state self-tests in a host repo, or runs `pack-tests` only in the pack repo. This repo tidies the two leftover Zero files.

## Observable condition

`pack-tests` passes on a feature PR in this repo.

## Why Deferred

The first 3 failures need a pack change, and North Star owns the pack.
