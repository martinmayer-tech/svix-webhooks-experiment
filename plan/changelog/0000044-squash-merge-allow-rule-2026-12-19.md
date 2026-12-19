# Changelog (0000044-squash-merge-allow-rule, 19 DEC 2026)

**Feature:** Squash merge allow rule
**Version:** 0.7.0
**PR:** [#10](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/10). The north-star skill sets the link in its post-merge commit

## What changed

- `.claude/settings.json` gains one allow rule for the squash merge command on this repository's PRs.
- `.gitignore` now ignores `.claude/*` and keeps `.claude/settings.json`. Git tracks that one file, so a fresh clone carries the rule.
- ADR-0025 records the rule and the options weighed.

## Why

The north star merges each feature with no human gate. The permission prompt on each squash merge stopped the loop at PR 7, PR 8, and PR 9. The human asked for an allow rule.

## Deviations

- `.gitignore` ignored all of `.claude/`. The design gained `.gitignore` in its paths, and ADR-0025 covers the tracked file.
- The U1 edit landed in P0, before its RED. RED ran the check against `origin/main`, and GREEN against `HEAD`.
- The version stays 0.7.0. The max-component-version policy derives it, and no component changed.

## Validation results

- Clean clone suite: lint and typecheck exit 0. 493 unit and 66 system tests passed.
- REQ-701 check: AC-1 and AC-2 pass in a fresh clone.
- Security: low. Two Low findings stay open (S-001 and S-002).
- Not verifiable in P3: the merge with no prompt. The P4 squash of PR 10 then ran with no prompt, so US-001 holds.

## Skipped phases

None
