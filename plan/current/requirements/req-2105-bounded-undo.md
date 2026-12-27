---
title: "Requirement: REQ-2105 - Bounded undo"
summary: "The portal holds at most 500 open undos."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2105 - Bounded undo

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-005
**Priority:** must-have

## User Story

As an operator, I know that a Svix outage cannot fill the memory of the portal.

## Functional Requirements

- Above 500 open undos, a lost create logs `webhook service create unconfirmed` at once and starts no undo.

## Acceptance Criteria

- [ ] AC-1: Cap
  - Given 500 open undos
  - When one more create gets lost
  - Then the portal logs one line, makes no delete call, and returns 502
