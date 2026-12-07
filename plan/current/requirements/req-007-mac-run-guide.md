---
title: "Requirement: REQ-007 - Mac run guide"
summary: "List the checks that only the Mac can run."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-007 - Mac run guide

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-004
**Priority:** must-have

## User Story

As the maintainer, I read one list of the cloud-blocked checks, so that I can run them later on the Mac.

## Functional Requirements

- `docs/mac-run-guide.md` lists each check with its command, its reason, and the feature that added it.
- `docs/manifest/mac-run-guide.yml` fixes its scope.
- Each later feature adds its own rows.

## Acceptance Criteria

- [ ] AC-1: Guide exists
  - Given the feature has merged
  - When the maintainer opens `docs/mac-run-guide.md`
  - Then it holds a table with the columns Check, Command, Reason, and Feature, with one row or more

## Dependencies

- None.
