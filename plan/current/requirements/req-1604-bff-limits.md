---
title: "Requirement: REQ-1604 - BFF limit"
summary: "The BFF refuses an address over 600 requests a minute."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1604 - BFF limit

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-001, US-003
**Priority:** must-have

## User Story

As an operator, I see one browser stopped at a set rate, so that it cannot flood the receiver.

## Functional Requirements

- Every route except `/health` counts against the address limit.
- The 429 reply carries the CORS headers, so the site can read it.
- `openapi.yaml` lists the 429 on every operation except `getHealth`.

## Acceptance Criteria

- [ ] AC-1: Request limit
  - Given a limit of 5 and an allowed origin
  - When one address sends 6 requests
  - Then the sixth gets 429 with `Retry-After`, `nosniff`, and the CORS header
  - And the receiver sees 5 calls
