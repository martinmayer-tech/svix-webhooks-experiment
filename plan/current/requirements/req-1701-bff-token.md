---
title: "Requirement: REQ-1701 - BFF sign-in token"
summary: "The BFF serves partner data only to a caller with the sign-in token."
status: "active"
version: "0.16.0"
---
# Requirement: REQ-1701 - BFF sign-in token

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I know that only a caller with my sign-in token can read my webhooks, so that my customers' data stays private.

## Functional Requirements

- The BFF needs `BFF_SIGN_IN_TOKEN` to start: 32 or more visible ASCII characters, and not the value of `RECEIVER_READ_TOKEN`.
- Each `/v1` route needs `Authorization: Bearer {token}`. `/health`, `/openapi.yaml`, and unknown routes do not.
- A 401 holds `UNAUTHORIZED`, one fixed message, and `WWW-Authenticate: Bearer`.
- `AUTH_FAILURES_PER_MINUTE` sets the failure limit. The default is 20. A request with no token does not count.
- A preflight from the allowed origin to a `/v1` path gets 204 and may send `Authorization`.

## Acceptance Criteria

- [ ] AC-1: Token check
  - Given a BFF with a sign-in token
  - When a caller sends no token, a wrong token, or the right one to each `/v1` route
  - Then the first two get 401 with no receiver call
  - And the right one gets the normal reply
- [ ] AC-2: Failure limit
  - Given a failure limit of 3
  - When one address sends 3 wrong tokens and then the right one
  - Then the fourth try gets 429 with `Retry-After`
  - And another address with the right token gets 200
  - And requests with no token never block the right one
- [ ] AC-3: Preflight
  - Given an allowed origin
  - When a browser on that origin sends a preflight for a `/v1` path
  - Then it gets 204 with that origin, `GET`, and `Authorization`
  - And a preflight from another origin, or for another path, gets 404 with no permission
