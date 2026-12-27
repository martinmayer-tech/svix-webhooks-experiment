---
title: "Requirement: REQ-2003 - Clean test server"
summary: "A system suite deletes the Svix applications that it made."
status: "active"
version: "0.19.0"
---
# Requirement: REQ-2003 - Clean test server

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Source:** US-003
**Priority:** must-have

## User Story

As a developer, I can run the tests many times on one Svix server, so that old applications never slow a run.

## Functional Requirements

- Each system suite that uses Svix deletes the applications that joined during the run.
- An application that existed before stays.

## Acceptance Criteria

- [ ] AC-1: Clean-up
  - Given a Svix server with one application
  - When every system suite has run
  - Then the server holds that one application only
