---
title: "Requirement: REQ-401 - Portal settings and health"
summary: "The portal reads its settings with clear start errors and serves a health route."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-401 - Portal settings and health

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I start the portal with clear errors for a bad setting, so that I can run it beside Svix.

## Functional Requirements

- `loadPortalSettings(env)` reads `SVIX_SERVER_URL`, `SVIX_AUTH_TOKEN`, `PORTAL_OPERATOR_TOKEN`, `PORTAL_ALLOW_HTTP`, `PORT`, and `HOST`.
- `SVIX_SERVER_URL` must be an absolute `http` or `https` URL.
- `PORTAL_OPERATOR_TOKEN` must hold at least 32 characters.
- `PORTAL_ALLOW_HTTP` takes `true` or `false` and defaults to `false`.
- `PORT` defaults to 3200 and `HOST` to `127.0.0.1`.
- A missing or bad value throws an error that names the variable. The message never holds a token value.
- The start prints that error and exits with code 1.
- `GET /health` returns 200 with `{ "status": "ok" }` and needs no token.

## Acceptance Criteria

- [ ] AC-1: Valid settings
  - Given every required variable with a valid value
  - When the portal loads its settings
  - Then it returns them with port 3200, host `127.0.0.1`, and `allowHttp` false
- [ ] AC-2: Bad settings name the variable
  - Given an operator token of 10 characters, or a missing Svix token
  - When the portal loads its settings
  - Then it throws an error that names the variable and holds no token value
- [ ] AC-3: Health
  - Given a running portal
  - When a client calls `GET /health` with no token
  - Then the reply is 200 with `{ "status": "ok" }`

## Dependencies

- None.
