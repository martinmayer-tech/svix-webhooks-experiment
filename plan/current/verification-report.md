---
title: "Verification Report - 0000044-squash-merge-allow-rule"
summary: "Each acceptance criterion checked in a fresh clone of the branch, and the merge guard triggered."
---
# Verification Report - 0000044-squash-merge-allow-rule

## What ran

- A fresh `git clone` of the branch at `52a30f4` into the scratchpad folder.
- `node` parsed `.claude/settings.json` in that clone and listed its keys and its allow list.
- `git ls-files .claude` and `git check-ignore -v .claude/skills` ran in that clone.
- The REQ-701 check script ran against `origin/main` and against `HEAD`.
- In P2, a Bash heredoc that named the merge command triggered `merge-guard`.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-701 AC-1 one allow rule | CLI | verified | The clone's settings file parsed. Its keys were `env`, `permissions`, `allowedTools`, `attribution`, `outputStyle`, and `hooks`. `permissions.allow` held 1 entry, the squash merge shape. The check found no machine path and no secret |
| Brief AC-2, REQ-701 AC-2 git tracks only the settings file | CLI | verified | `git ls-files .claude` printed `.claude/settings.json` only. `git check-ignore -v .claude/skills` matched `.gitignore:2:.claude/*` |
| REQ-701 RED against the base | CLI | verified | The check against `origin/main` exited 1 with `AC-1 fail: no tracked settings file` |
| Merge guard still checks the whole command | Hook / gate | verified | A heredoc that named the merge command was blocked with `merge-guard: Merge blocked. The command is not one of the two allowed squash-merge shapes` |
| US-001 merge with no prompt | Side effects | not-verifiable | Only the P4 merge of this run's PR can show it. The changelog records the outcome |

## Not verifiable

- US-001: whether the session runs the merge with no prompt. A-001 holds this assumption. The P4 merge tests it.
