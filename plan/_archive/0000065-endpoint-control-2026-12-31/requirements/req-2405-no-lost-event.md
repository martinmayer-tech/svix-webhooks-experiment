---
title: "Requirement: REQ-2405 - Zero lost events"
summary: "On the whole system, a rotation and a move lose no event."
status: "active"
version: "0.23.0"
---
# Requirement: REQ-2405 - Zero lost events

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Source:** US-005
**Priority:** must-have

## User Story

As an operator, I see a partner rotate a secret and move a receiver with no lost event.

## Functional Requirements

- The proof uses the real services and a real Svix server.

## Acceptance Criteria

- [ ] AC-1: Overlap
  - Given a receiver that holds the old secret
  - When the partner rotates the secret and an API change publishes an event
  - Then the receiver accepts the event
- [ ] AC-2: Move
  - Given a second receiver that holds the new secret only
  - When the partner changes the URL to it and an API change publishes an event
  - Then the second receiver accepts the event
