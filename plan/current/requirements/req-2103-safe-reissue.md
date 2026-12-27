---
title: "Requirement: REQ-2103 - Safe reissue"
summary: "A failed reissue never leaves a partner without a token that works."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2103 - Safe reissue

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I can reissue a token during a Svix fault, so that the partner always holds a token that works.

## Functional Requirements

- The first write stages the new hash beside the old one. The portal accepts a token that matches either.
- The second write keeps the new hash only.
- If the first write fails, the portal puts the old metadata back and returns 502.
- If the second write fails, the portal returns 200 with the new token and `oldTokenRevoked: false`, and logs one error line.

## Acceptance Criteria

- [ ] AC-1: First write lost
  - Given a Svix that stores the first write and loses its reply
  - When the operator reissues the token
  - Then the reply is 502 and the old token still works
- [ ] AC-2: Second write lost
  - Given a Svix that fails or loses the second write
  - When the operator reissues the token
  - Then the reply holds a token that works, and `oldTokenRevoked` is false
- [ ] AC-3: No fault
  - Given a Svix that answers
  - When the operator reissues the token
  - Then the new token works, the old one gets 401, and `oldTokenRevoked` is true
