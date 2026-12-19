---
title: "Scope - Squash merge allow rule"
summary: "In, out, and deferred scope for the squash merge allow rule."
status: "active"
version: "0.7.0"
---
# Scope - Squash merge allow rule

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000044-squash-merge-allow-rule
**Version:** 0.7.0

## In Scope

- One `permissions.allow` entry in `.claude/settings.json` for the squash merge shape.
- A `.gitignore` negation rule so git tracks `.claude/settings.json`.
- ADR-0025 and the 0.7.0 version.

## Out of Scope

- Other merge methods, other merge shapes, and other repositories.
- Any change to `merge-guard`, setup, or the permission mode.

## Deferred

Nothing deferred.
