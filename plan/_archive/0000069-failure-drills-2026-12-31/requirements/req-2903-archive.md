---
title: "Requirement: REQ-2903 - Archive and replay"
summary: "The operator replays a period, and each partner gets what it missed."
status: "active"
version: "0.28.0"
---
# Requirement: REQ-2903 - Archive and replay

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I send the events of a period again after the queue store fails.

## Functional Requirements

- The system stack keeps each `core-api` event for 14 days.
- The operations guide holds the replay steps and says when to use them.

## Acceptance Criteria

- [ ] AC-1: Lost queue store
  - Given messages that waited in the queue store when it lost its content
  - When the operator follows the replay steps
  - Then each partner gets each missing event
- [ ] AC-2: No needless repeat
  - Given events that a partner already got
  - When the same replay runs
  - Then that partner gets no repeat
