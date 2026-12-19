---
title: "Discovery - 0000044-squash-merge-allow-rule"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000044-squash-merge-allow-rule

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Seven components in `src/` beside seven archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` at `6a6e43d`, one commit past `origin/main` at `e30a255` |
| Skills inbox | `empty` |
| Track | `light` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.7.0`.
- The auto-mode classifier refused the squash merges of PR 7, PR 8, and PR 9. The human granted each exact command once.
- The human asked for an allow rule so the agent merges with no prompt.
- `.claude/settings.json` has no `permissions` key. It holds `env`, `allowedTools`, `attribution`, `outputStyle`, and `hooks`.
- The cloud session docs say an allow rule in the repo's `.claude/settings.json` stops the prompt for that command.
- `merge-guard` still admits only the two squash shapes. The rule matches one of them.
- `gate-write` blocks any edit while no run is active. This run makes the edit legal.
