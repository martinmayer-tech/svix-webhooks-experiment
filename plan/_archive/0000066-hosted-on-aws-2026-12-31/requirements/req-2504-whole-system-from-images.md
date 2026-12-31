---
title: "Requirement: REQ-2504 - The whole system from images"
summary: "An event crosses the system in containers only."
status: "active"
version: "0.24.0"
---
# Requirement: REQ-2504 - The whole system from images

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I see an event cross the whole system in containers, so that I trust the images.

## Functional Requirements

- The proof uses the six images, a real Svix server, and fake AWS.

## Acceptance Criteria

- [ ] AC-1: Event
  - Given six containers
  - When a partner writes through `core-api`
  - Then the partner BFF shows the event, and the site serves its page
- [ ] AC-2: Restart
  - Given a `core-api` container that stops while the bus refuses calls
  - When a second one starts on the same outbox folder
  - Then it sends the waiting event
