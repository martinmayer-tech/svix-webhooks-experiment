---
title: "Requirement: REQ-2205 - Routed dispatch"
summary: "An owned event makes one Svix message, at its partner."
status: "active"
version: "0.21.0"
---
# Requirement: REQ-2205 - Routed dispatch

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I know that my customer and order events reach my endpoints only.

## Functional Requirements

- The dispatcher sends an owned event to the application with the id `partnerId`.
- A catalogue event goes to every application, as before.
- If no such application exists, the event goes to nobody. The dispatcher logs an error line with the event id and type.

## Acceptance Criteria

- [x] AC-1: Owned
  - Given three partners and an order event of the second
  - When the dispatcher sends it
  - Then the second application gets one message, and the others get none
- [x] AC-2: Unknown partner
  - Given an order event of a partner that Svix does not hold
  - When the dispatcher reads it
  - Then no application gets it, the queue drops it, and one error line holds its id
- [x] AC-3: Catalogue
  - Given three partners and a product event
  - When the dispatcher sends it
  - Then each application gets one message
