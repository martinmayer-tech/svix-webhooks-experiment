# Security Report - Squash merge allow rule

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000044-squash-merge-allow-rule
**Wave:** not waved
**Version:** 0.7.0

> It is advisory - the review makes no code changes. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low
- **Components Reviewed:** `.claude/settings.json`, `.gitignore`
- **Review Scope:** configuration review and threat model. No code or dependency changed.

The review found no Critical, High, or Medium finding. Two Low findings stay open.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Rule width | `.claude/settings.json:7` names one shape: the `PUT` merge call with `merge_method=squash` on this repository only | sound |
| Wildcard | The `*` sits in the PR number. `merge-guard` blocks a chained, piped, or redirected command before it runs, so the wildcard admits no second command | sound |
| Credentials | The settings file holds one variable, `CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR`. It holds no token, key, or password. The check scanned for `AKIA`, `secret`, and home paths | sound |
| Machine paths | Hook commands read `${CLAUDE_PROJECT_DIR}`. The file holds no absolute path | sound |
| Tracked scope | `.gitignore:2-3` tracks `.claude/settings.json` only. Skills, hooks, and output styles stay ignored | sound |
| P3 and CI gates | The rule removes only the prompt. The ship step still merges after a clean P3 and green CI | sound |

## Findings

| ID | Finding | Location | Severity | Mitigation |
|----|---------|----------|----------|------------|
| S-001 | The rule lets the agent squash any PR in this repository with no prompt, including one it did not raise | `.claude/settings.json:7` | Low | Not mitigated. The ship skill merges only its own PR. Branch protection on `main` would add a server-side check |
| S-002 | A later edit can put a secret in the tracked settings file, and git would publish it | `.claude/settings.json`, `.gitignore:3` | Low | Not mitigated. The P3 review reads the file each run. A secret scan in CI would catch it (R-003) |

## Risk register cross-check

- R-001 (wildcard width): mitigated by `merge-guard`, confirmed above.
- R-003 (secret in the tracked file): open, as S-002.

## Top actions before production

1. Add branch protection on `main` with required checks, so a merge needs green CI on the server.
2. Add a secret scan to CI for tracked configuration files.
