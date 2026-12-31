---
title: "Requirement: REQ-2402 - Rotate the signing secret"
summary: "A partner gets a new signing secret, and the old one signs for 24 hours more."
status: "active"
version: "0.23.0"
---
# Requirement: REQ-2402 - Rotate the signing secret

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I replace the signing secret, so that a leaked secret stops being useful and no delivery fails.

## Functional Requirements

- Svix makes the new secret.
- Both secrets sign each delivery for 24 hours.

## Acceptance Criteria

- [ ] AC-1: Rotated
  - Given an endpoint of the partner
  - When the partner rotates the secret
  - Then the reply holds the new secret, and the next delivery passes a check with either secret
- [ ] AC-2: Refused
  - Given ten rotations in 24 hours, or an endpoint of another partner
  - When the partner rotates the secret
  - Then the reply is 409 or 404, and the secret stays
