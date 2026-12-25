---
title: "Requirement: REQ-1304 - BFF settings and summary"
summary: "The BFF refuses a RECEIVER_URL with a user part at start-up, and maps a receiver 400 on the summary call to 502."
status: "active"
version: "0.12.0"
---
# Requirement: REQ-1304 - BFF settings and summary

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Source:** US-004
**Priority:** must-have

## User Story

As an operator, I see a named error for a bad receiver URL, and the summary replies match the contract.

## Functional Requirements

- This requirement fixes probe findings C3 and C4.
- C3: `loadSettings` refuses a `RECEIVER_URL` whose parsed `username` or `password` is not empty (ADR-0037).
- C3: the error message is "RECEIVER_URL must be an absolute http or https URL with no user part.". It never echoes the value.
- C3: a URL with no user part keeps its present reading, path and port included.
- C4: `GET /v1/summary` maps a receiver 400 to 502 `UPSTREAM_ERROR`. The summary sends a fixed query, so no client input can cause the 400.
- C4: `GET /v1/webhooks` keeps its mapping of a receiver 400 to 400 `VALIDATION_ERROR` (ADR-0031).
- C4: the receiver client takes the 400 mapping as a flag per call. The summary call turns it off.
- The `getSummary` contract keeps its 200 and 502 replies. No contract text changes.
- The unit test lives at `src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts`.

## Acceptance Criteria

- [ ] AC-1: A receiver URL with a user part stops the start
  - Given BFF settings with a valid read token
  - When `loadSettings` reads `RECEIVER_URL` as `http://user@127.0.0.1:3300` and as `http://user:pw@127.0.0.1:3300`
  - Then each call throws the fixed message that names `RECEIVER_URL`
  - And no message holds `user` or `pw`
- [ ] AC-2: A receiver 400 on the summary gets 502
  - Given a BFF whose receiver answers every call with 400
  - When the client sends `GET /v1/summary`
  - Then the reply is 502 `UPSTREAM_ERROR`, a status the `getSummary` contract lists
- [ ] AC-3: The list mapping holds
  - Given the same BFF
  - When the client sends `GET /v1/webhooks`
  - Then the reply is 400 `VALIDATION_ERROR`, as before

## Dependencies

- REQ-505 for the BFF views and settings.
- ADR-0023 and ADR-0031 for the BFF read rules, extended by ADR-0037.

## Input Validation

- [ ] Input source: env var `RECEIVER_URL`
- [ ] Allowed character pattern: an absolute `http` or `https` URL with an empty user part
- [ ] maximum length: no fixed length, as today
- [ ] Failure behaviour: the start stops with a fixed message that names the variable
- [ ] Logging policy: raw value not logged
