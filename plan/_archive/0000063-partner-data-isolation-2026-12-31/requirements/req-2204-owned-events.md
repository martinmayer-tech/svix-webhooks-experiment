---
title: "Requirement: REQ-2204 - Owned events"
summary: "Each customer and order event names its partner, or fails its schema."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2204 - Owned events

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-004
**Priority:** must-have

## User Story

As an integrator, I read the owner from each customer and order event, so that no consumer has to guess it.

## Functional Requirements

- The five customer and order event types require `partnerId` beside `type`.
- The six catalogue event types refuse it.

## Acceptance Criteria

- [x] AC-1: Schema
  - Given a customer or order event with no `partnerId`, and a product event with one
  - When the validator reads it
  - Then it refuses both
- [x] AC-2: Emission
  - Given a write of each customer and order type
  - When `core-api` sends the event
  - Then the event names the partner of the record
