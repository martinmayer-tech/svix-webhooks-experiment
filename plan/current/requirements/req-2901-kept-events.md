---
title: "Requirement: REQ-2901 - Kept events"
summary: "A refused event ends in the dead-letter queue, and the redrive sends it."
status: "active"
version: "0.28.0"
---
# Requirement: REQ-2901 - Kept events

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I find each event that the dispatcher refuses, so that I can repair the cause and send it on.

## Functional Requirements

- The dispatcher deletes an event only when it needs no more work.
- One error line names each refused event, with no field of its data.
- The operations guide lists any refused event, also one that is no JSON, and says how to delete one.

## Acceptance Criteria

- [ ] AC-1: Bad event
  - Given an event that fails its schema check
  - When the dispatcher reads it
  - Then it logs one line and leaves the event on the queue
- [ ] AC-2: No application
  - Given a customer or order event whose partner has no application
  - When the dispatcher reads it
  - Then it logs one line and leaves the event on the queue
- [ ] AC-3: Way back
  - Given a refused event in the dead-letter queue
  - When the operator repairs the cause and follows the redrive steps
  - Then the partner gets the event
