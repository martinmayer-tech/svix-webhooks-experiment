---
title: "Requirement: REQ-1605 - Receiver limit"
summary: "The receiver refuses an address after 20 failed auth or signature checks, and never limits a valid delivery."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1605 - Receiver limit

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-002, US-003
**Priority:** must-have

## User Story

As an operator, I see guesses at the delivery auth stop, and every real event still arrives.

## Functional Requirements

- `POST /webhooks` and the read routes check the failed auth limit in `onRequest`, before the body.
- A 401 counts as one failure: a wrong auth value, a bad signature, or a wrong read token.
- No limit applies to the count of valid requests.
- `openapi.yaml` lists the 429 on the delivery and read operations.

## Acceptance Criteria

- [ ] AC-1: Failed auth limit
  - Given 20 deliveries with a wrong auth value from one address
  - When the address sends one more with a 300 KiB body
  - Then it gets 429, not 413
- [ ] AC-2: Valid deliveries pass
  - Given the default limits
  - When one address sends 1,000 valid deliveries
  - Then each gets 204
