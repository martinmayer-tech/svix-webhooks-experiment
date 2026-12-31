---
title: "Requirement: REQ-2703 - Send stuck events back"
summary: "An operator repairs a fault by a guide, and each stuck event then reaches the partner once."
status: "active"
version: "0.26.0"
---
# Requirement: REQ-2703 - Send stuck events back

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I send stuck events back once the fault is gone, so that the partner gets each one.

## Functional Requirements

- `docs/operations-guide.md` holds one section for each alarm, with its cause and its repair.
- The guide lists stuck events by id and type, and prints no customer data.
- The guide sends the stuck events back with one AWS command.

## Acceptance Criteria

- [ ] AC-1: Redrive
  - Given an event that used up its tries while the Svix database was away
  - When the operator runs the steps of the guide
  - Then the partner gets the event
- [ ] AC-2: No repeat
  - Given an event that already reached the partner
  - When it comes back from the dead-letter queue
  - Then the partner gets nothing new
- [ ] AC-3: One section for each alarm
  - Given the templates and the guide
  - When a test compares them
  - Then each alarm has a section, and each name in a command exists
