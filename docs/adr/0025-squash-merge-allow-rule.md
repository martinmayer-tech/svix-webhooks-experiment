---
title: "ADR 0025: Allow rule for the agent squash merge"
summary: "A tracked .claude/settings.json holds one allow rule for the squash merge command, so the agent merges with no permission prompt."
status: "proposed"
component: "project"
version: "0.7.1"
---
# ADR-0025 - Allow rule for the agent squash merge

**Feature:** 0000044-squash-merge-allow-rule
**Component:** project
**Decided by:** agent
**File:** `docs/adr/0025-squash-merge-allow-rule.md`
**Date:** 2026-12-16T21:14:00Z

## Context

The north star merges each feature with no human gate. The auto-mode classifier refused the squash merges of PR 7, PR 8, and PR 9. The human granted each one by hand and asked for an allow rule. `.gitignore` ignored all of `.claude/`, so no settings file reached a fresh clone.

## Decision

- `.claude/settings.json` holds one `permissions.allow` entry: `Bash(gh api -X PUT repos/martinmayer-tech/svix-webhooks-experiment/pulls/*/merge -f merge_method=squash)`.
- `.gitignore` ignores `.claude/*` and keeps `!.claude/settings.json`, so git tracks the settings file only.
- `merge-guard` still checks the whole command. The P3 and green CI gates still apply before each merge.

## Options weighed

| Option | Result |
|--------|--------|
| A tracked allow rule for one command shape | Chosen. It stops the prompt for that shape only. |
| A wider rule, such as `Bash(gh api:*)` | Rejected. It allows any GitHub write. |
| A different permission mode | Rejected. The human picks the mode, and it widens every command. |
| GitHub auto-merge | Rejected. `pack-tests` always fails on 4 known tests, so it never fires. |
| Keep a human grant per merge | Rejected. It is the gate the human asked to remove. |

## Consequences

- Setup merges its hooks into the tracked file. A rerun of setup can change it, and that change shows in `git status`.
- The settings file holds no secret and no machine path. A new secret in it would reach the repository.
