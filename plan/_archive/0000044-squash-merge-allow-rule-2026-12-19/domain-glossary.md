---
title: "Domain Glossary - Squash merge allow rule"
summary: "Terms the squash merge allow rule run uses."
status: "active"
version: "0.7.0"
---
# Domain Glossary - Squash merge allow rule

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000044-squash-merge-allow-rule

## Terms

| Term | Definition | Example |
|------|-----------|---------|
| Allow rule | A `permissions.allow` entry in Claude Code settings that runs a matching tool call with no prompt | `Bash(gh api -X PUT repos/.../pulls/*/merge -f merge_method=squash)` |
| Squash merge shape | One of the two merge commands that `merge-guard` admits | `gh api -X PUT repos/{owner}/{repo}/pulls/{n}/merge -f merge_method=squash` |
