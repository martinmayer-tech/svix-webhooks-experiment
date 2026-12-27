# Security Report - Dispatch delay by partner count

**Skill:** [validate-and-accept](../../.claude/skills/ravintio-validate-and-accept/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Wave:** not waved
**Version:** 0.19.0

> It is advisory. All findings require human review before action.

## Summary

- **Overall Risk Assessment:** low. The run changes one limit and adds one setting.
- **Components Reviewed:** webhook-dispatcher, and the test set-ups of four other components
- **Review Scope:** the whole code change, read by the agent that wrote it

No fresh reviewer read this change. The service code changes in three files, by about 10 lines.

## Verified Controls

| Area | Evidence | Result |
|------|----------|--------|
| Setting | Six bad values stopped the start. The error holds the name and the range only | sound |
| Upper limit | 256 calls, so a typo cannot flood Svix | sound |
| Clean-up helper | An application that existed before each of five suites was still there after it | sound |
| Secrets | The helper reads the JWT secret from the environment. Its errors hold a status and a method only | sound |

## Findings

| ID | Severity | Category | Component | Description | Recommendation | Status |
|----|----------|----------|-----------|-------------|----------------|--------|
| S-001 | info | dos | webhook-dispatcher | Partners whose endpoints refuse slow every partner, because Svix tries each delivery again | State the measured effect in the docs | accepted, in `docs/quirks.md` |
| S-002 | info | dos | webhook-dispatcher | Under load, Svix takes all 100 PostgreSQL connections | State it in the docs | accepted, in `docs/quirks.md` |

## Risk register

- R-001 to R-004 stay open as stated limits.

## Before production

- Measure the delay on the production machine with the load spec.
- Give PostgreSQL more connections than Svix can open.
