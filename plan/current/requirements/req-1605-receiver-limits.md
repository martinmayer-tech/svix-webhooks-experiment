---
title: "Requirement: REQ-1605 - Receiver limit"
summary: "The receiver refuses reads from an address after 20 wrong read tokens, and never limits a delivery."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1605 - Receiver limit

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-002, US-003
**Priority:** must-have

## User Story

As an operator, I see guesses at the read token stop, and every real event still arrives.

## Functional Requirements

- The read routes check the failed auth limit before the read token. A wrong read token counts as one failure.
- `POST /webhooks` has no limit. Svix sends for every partner from one address, so another partner could cause failures there and block real events (ADR-0045).
- A refused delivery never counts as a failure.
- `openapi.yaml` lists the 429 on the two read operations.

## Acceptance Criteria

- [ ] AC-1: Failed read limit
  - Given 20 reads with a wrong token from one address
  - When the address reads with the right token
  - Then it gets 429 with `Retry-After`, and a second address with the right token gets 200
- [ ] AC-2: Deliveries always pass
  - Given 50 deliveries with a bad signature and 20 wrong read tokens from one address
  - When the address sends 700 valid deliveries
  - Then each gets 204
