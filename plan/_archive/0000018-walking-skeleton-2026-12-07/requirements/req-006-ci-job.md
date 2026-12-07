---
title: "Requirement: REQ-006 - CI job"
summary: "Run lint, type check, unit, and system API tests on every PR."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-006 - CI job

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Source:** US-004
**Priority:** must-have

## User Story

As the maintainer, I see lint, type check, unit, and system API tests run on every PR, so that a broken change can't merge.

## Functional Requirements

- A GitHub Actions workflow runs on every PR to `main` and every push to `main`.
- It runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run test:system`.
- The system API tests start `core-api` through the Playwright `webServer` setting, with a key made for the run.

## Acceptance Criteria

- [ ] AC-1: Green run
  - Given a PR whose code passes every check
  - When CI runs
  - Then the `build-and-test` job passes
- [ ] AC-2: Red run
  - Given a failing test on the branch
  - When the local `npm test` runs
  - Then it exits non-zero, which fails the same CI step

## Dependencies

- REQ-001 to REQ-005.
