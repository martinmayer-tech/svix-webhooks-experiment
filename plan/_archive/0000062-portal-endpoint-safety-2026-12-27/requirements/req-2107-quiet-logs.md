---
title: "Requirement: REQ-2107 - Quiet logs"
summary: "Request lines hold the route template, and each odd router error gets a line."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2107 - Quiet logs

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-007
**Priority:** must-have

## User Story

As an operator, I find no partner input in a request log line, and a line for each odd router error.

## Functional Requirements

- The portal and the BFF log the route template, never the raw path or query.
- The dispatcher logs the error code of each router error that is not a 400.

## Acceptance Criteria

- [x] AC-1: Template
  - Given a request with a marker in its path or query, on a known and an unknown route
  - When the portal or the BFF logs it
  - Then no line holds the marker
- [x] AC-2: Router error
  - Given a router error that is not a 400
  - When the dispatcher answers 404
  - Then one error line holds its code
