---
title: "Requirement: REQ-2904 - Drill at 1,000 partners"
summary: "Each part stops under load, and each accepted write reaches each partner."
status: "active"
version: "0.28.0"
---
# Requirement: REQ-2904 - Drill at 1,000 partners

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I know what the system carries and what each stop does.

## Functional Requirements

- The drill uses the containers of the templates and stops a part in the middle of a burst.
- The docs state the measured rate, the machine, and the first limit.
- The docs say what each stop does and what the operator must do.

## Acceptance Criteria

- [ ] AC-1: No loss
  - Given 1,000 partners with one endpoint each, and writes that go on
  - When the hub, `core-api`, the database, the queue store, and the receivers each stop and start
  - Then each accepted write reaches each partner
- [ ] AC-2: Capacity
  - Given the finished drill
  - When an operator reads the docs
  - Then they state the rate, the delay, and the effect of each stop
