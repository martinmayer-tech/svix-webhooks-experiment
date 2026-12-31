---
title: "Requirement: REQ-2306 - Proof on the whole system"
summary: "A partner finds and repairs a failed delivery on the page."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2306 - Proof on the whole system

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-006
**Priority:** must-have

## User Story

As an operator, I see a partner find and repair a failed delivery with no help.

## Functional Requirements

- The proof runs the portal, `core-api`, the dispatcher, Svix, and a receiver.

## Acceptance Criteria

- [x] AC-1: Repair
  - Given a stopped receiver and one product create
  - When the partner sees the failed attempt, starts the receiver, and retries on the page
  - Then the receiver holds the event
- [x] AC-2: Test
  - Given the running receiver
  - When the partner sends a test event of an order on the page
  - Then the receiver accepts it
