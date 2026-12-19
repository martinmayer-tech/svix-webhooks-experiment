---
title: "Acceptance Evidence - 0000044-squash-merge-allow-rule"
summary: "Checks, security, and execution evidence for the squash merge allow rule PR."
---
# Acceptance Evidence - 0000044-squash-merge-allow-rule

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library |
| `npm audit` | Not run. No dependency changed |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 493 passed, 0 failed |
| System tests (`npm run test:system`) | 66 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| REQ-701 settings check | AC-1 and AC-2 pass in a fresh clone. The same check fails against `origin/main` |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step |

Self-correct cycles in P3: 0.

## Requirement coverage

| Requirement | Check | Every criterion covered |
|-------------|-------|------------------------|
| REQ-701 squash merge allow rule | The settings check script, AC-1 and AC-2 | yes |

## Security

- Overall risk: low. No Critical, High, or Medium finding.
- S-001 (Low): the rule allows a squash of any PR in this repository with no prompt.
- S-002 (Low): a later edit could put a secret in the tracked settings file.

## Execution evidence

- A fresh clone tracked `.claude/settings.json` only, and its allow list held the one squash entry.
- `merge-guard` blocked a heredoc that named the merge command.
- Not verifiable in P3: the merge with no prompt (US-001). The P4 merge shows it.

## Search evidence

No check reported a missing program.

## Docs edit pass

- Changed docs: `docs/adr/0025-squash-merge-allow-rule.md` and `docs/decisions-index.md`, 40 added lines.
- Cycles: 1, run by a fresh subagent. It split 2 sentences in the ADR. `prose-check.mjs` exit 0 on 2 files.
