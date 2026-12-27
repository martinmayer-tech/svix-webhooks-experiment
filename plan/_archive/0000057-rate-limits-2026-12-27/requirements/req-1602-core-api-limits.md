---
title: "Requirement: REQ-1602 - core-api limits"
summary: "core-api refuses an address or a key over 600 requests a minute, and an address after 20 wrong keys."
status: "active"
version: "0.15.0"
---
# Requirement: REQ-1602 - core-api limits

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Source:** US-001, US-002, US-003
**Priority:** must-have

## User Story

As an operator, I see one caller stopped at a set rate, and an address refused after repeated wrong keys.

## Functional Requirements

- Every route except `/health` counts against the address limit.
- A route that needs a key first checks the failed auth limit, then judges the key.
- A wrong or missing key counts as one failure. A right key counts against that key's own limit.
- The 429 body holds code `RATE_LIMITED` and the message `Too many requests.`. The reply holds `Retry-After` in whole seconds, from 1 to 60.
- `openapi.yaml` lists the 429 on every operation except `getHealth`.

## Acceptance Criteria

- [x] AC-1: Request limit
  - Given a limit of 5
  - When one address sends 6 requests with the right key
  - Then the sixth gets 429 with `Retry-After`
  - And `/health` still answers 200
- [x] AC-2: Failed key limit
  - Given 20 wrong keys from one address
  - When the address sends the right key
  - Then it gets 429, and a second address with the right key gets 200
- [x] AC-3: Real process
  - Given a started `core-api` with `AUTH_FAILURES_PER_MINUTE=3`
  - When a client sends 3 wrong keys and then the right one over HTTP
  - Then the last reply is 429
