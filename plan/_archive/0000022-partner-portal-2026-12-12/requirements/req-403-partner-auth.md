---
title: "Requirement: REQ-403 - Partner auth"
summary: "The portal checks each partner token in constant time and keeps each partner inside their own application."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-403 - Partner auth

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I call the portal with my token, so that I see only my own endpoints.

## Functional Requirements

- Every `/v1/` route needs `Authorization: Bearer {token}`. Operator routes take the operator token. Partner routes take a partner token.
- A missing header, a malformed token, an unknown partner id, or a hash mismatch gets 401 with code `UNAUTHORIZED`.
- The portal compares SHA-256 digests with `timingSafeEqual`.
- A partner route reads and writes only inside the partner's own Svix application.
- An endpoint id from another application gets 404, the same as an unknown id.
- The request log redacts the `authorization` header.

## Acceptance Criteria

- [ ] AC-1: Missing or wrong token
  - Given a partner with a valid token
  - When a client calls `GET /v1/endpoints` with no token, then with the token's last character changed
  - Then both replies are 401 with code `UNAUTHORIZED`
- [ ] AC-2: Isolation
  - Given partners A and B, each with one endpoint
  - When partner A reads, deletes, or changes the auth of B's endpoint id
  - Then each reply is 404, and B's endpoint stays unchanged
- [ ] AC-3: No token in the logs
  - Given a captured log stream
  - When a partner makes three calls
  - Then no log line holds the token or its secret part

## Dependencies

- REQ-402 for the token format.
