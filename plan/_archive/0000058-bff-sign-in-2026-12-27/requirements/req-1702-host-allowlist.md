---
title: "Requirement: REQ-1702 - Host allowlist"
summary: "The BFF refuses a request for a host name that it does not serve."
status: "active"
version: "0.16.0"
---
# Requirement: REQ-1702 - Host allowlist

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I know that a hostile web page can't reach my BFF through its own host name, so that nothing leaks.

## Functional Requirements

- The BFF accepts `localhost`, `127.0.0.1`, `[::1]`, a specific `HOST`, and each name in `BFF_ALLOWED_HOSTS`.
- The check ignores the port and the letter case.
- Any other name gets 421 `MISDIRECTED_REQUEST`. The reply never echoes the name.
- `/health` skips the check.

## Acceptance Criteria

- [x] AC-1: Foreign name
  - Given a BFF on loopback
  - When a request with the right token names a foreign host, or a name that holds an accepted one
  - Then it gets 421 and the receiver sees no call
- [x] AC-2: Accepted names
  - Given `BFF_ALLOWED_HOSTS` with one name
  - When requests name that host, the loopback names, or any port
  - Then each one gets the normal reply
- [x] AC-3: Settings
  - Given a bad `BFF_ALLOWED_HOSTS`, or a missing, short, or reused `BFF_SIGN_IN_TOKEN`
  - When the BFF starts
  - Then it stops with a line that names the variable and holds no value
