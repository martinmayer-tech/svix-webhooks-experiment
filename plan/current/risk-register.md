---
title: "Risk Register - Squash merge allow rule"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.7.1"
---
# Risk Register - Squash merge allow rule

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000044-squash-merge-allow-rule
**Version:** 0.7.1
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | The `*` in the rule admits a command beyond one PR merge | low | high | `merge-guard` blocks a chained, piped, or redirected command and any other merge shape | mitigated |
| R-002 | operational | A setup rerun rewrites the tracked settings file and leaves the tree dirty | medium | low | Setup merges additively and keeps `permissions`. A dirty file shows in `git status` | accepted |
| R-003 | security | A later edit puts a secret in the tracked settings file | low | high | The P3 security review reads the file. The pack check for credentials runs on each PR | open |

## Assumptions Logged as Risks

This section logs documented assumptions from the specification with likelihood: medium.

| ID | Assumption | Impact if Wrong | Status |
|----|-----------|----------------|--------|
| A-001 | The cloud session reads allow rules from the repo `.claude/settings.json` | The prompt stays, and the human grants each merge | open |
