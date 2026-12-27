---
title: "Requirement: REQ-1603 - Portal limits"
summary: "The portal refuses an address over its limits before it reads Svix, and limits each partner."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1603 - Portal limits

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-001, US-002, US-003
**Priority:** must-have

## User Story

As an operator, I see fake tokens stop at the portal, so that they cost Svix nothing.

## Functional Requirements

- Every route except `/health` counts against the address limit.
- Each operator and partner route checks the failed auth limit before it reads its token.
- A 401 counts as one failure. A Svix fault does not.
- A partner that passes counts against its own limit, by partner id.
- `openapi.yaml` lists the 429 on every operation except `getHealth`.

## Acceptance Criteria

- [ ] AC-1: No Svix read past the limit
  - Given 20 fake partner tokens of the right form from one address
  - When the address sends 100 more
  - Then each gets 429, and Svix sees 20 reads in all
- [ ] AC-2: Svix fault
  - Given a Svix server that fails 30 times
  - When a partner sends its right token each time
  - Then each reply is 502, and none is 429
- [ ] AC-3: Partner limit
  - Given one partner at its limit from two addresses
  - When a third address uses its token
  - Then it gets 429, and another partner gets 200
