---
title: "Requirement: REQ-005 - CI workflow"
summary: "A GitHub Actions workflow that runs lint, type check, unit tests, and the stack health check."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-005 - CI workflow

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Source:** US-005
**Priority:** must-have

## User Story

As a reviewer, I see check and stack results on each pull request, so that a broken base never merges.

## Functional Requirements
- `.github/workflows/ci.yml` runs on pull requests to any branch and on pushes to `main`, `initiative/**`, and `feat/**`.
- Job `check` on `ubuntu-latest` with Node 22 runs `npm ci`, `npm run lint`, `npm run typecheck`, and `npm test`.
- Job `stack` on `ubuntu-latest` pulls the images, then runs `npm run stack:up` and fails when any service is unhealthy after 120 seconds. It prints the service logs on failure and stops the stack at the end.

## Acceptance Criteria
- [ ] AC-1: Check job
  - Given a pull request from `feat/0000002-platform-skeleton`
  - When CI runs
  - Then job `check` runs lint, type check, and unit tests and passes
- [ ] AC-2: Stack job
  - Given the same pull request
  - When CI runs
  - Then job `stack` reports every service healthy within 120 seconds after the pull and passes

## Dependencies
- REQ-001, REQ-003.
