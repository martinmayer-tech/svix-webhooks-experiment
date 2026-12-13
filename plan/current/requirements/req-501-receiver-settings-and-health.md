---
title: "Requirement: REQ-501 - Receiver settings and health"
summary: "The receiver and the BFF read their settings with clear start errors and serve a health route."
status: "active"
version: "0.6.0"
---
# Requirement: REQ-501 - Receiver settings and health

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I start the receiver with my endpoint secret and auth option, so that it accepts only my own deliveries.

## Functional Requirements

- The receiver `loadSettings(env)` in `src/partner-receiver/src/settings.ts` reads the receiver variables in `design.md`.
- `RECEIVER_SIGNING_SECRET` must start with `whsec_`.
- `RECEIVER_AUTH_TYPE` takes `none`, `bearer`, `apiKey`, or `basic`.
- `bearer` needs `RECEIVER_AUTH_TOKEN`. `apiKey` needs `RECEIVER_API_KEY`, and `RECEIVER_API_KEY_HEADER` defaults to `X-API-Key`. `basic` needs `RECEIVER_BASIC_USERNAME` and `RECEIVER_BASIC_PASSWORD`.
- `RECEIVER_READ_TOKEN` must hold at least 32 characters.
- `RECEIVER_MAX_EVENTS` takes a whole number from 1 to 100000 and defaults to 1000.
- The receiver `PORT` defaults to 3300 and `HOST` to `127.0.0.1`.
- The BFF `loadSettings(env)` in `src/partner-bff/src/settings.ts` reads `RECEIVER_URL`, `RECEIVER_READ_TOKEN`, `BFF_ALLOWED_ORIGIN`, `PORT`, and `HOST`.
- `RECEIVER_URL` must be an absolute `http` or `https` URL. `BFF_ALLOWED_ORIGIN`, when set, must be an origin with no path.
- The BFF `PORT` defaults to 3400 and `HOST` to `127.0.0.1`.
- A missing or bad value throws an error that names the variable. The message never holds a secret, key, password, or token value.
- Each start prints that error and exits with code 1.
- `GET /health` on each service returns 200 with `{ "status": "ok" }` and needs no auth.
- `GET /openapi.yaml` on each service returns its contract.

## Acceptance Criteria

- [ ] AC-1: Valid settings
  - Given a signing secret, auth type `bearer` with a token, and a read token of 32 characters
  - When the receiver loads its settings
  - Then it returns them with port 3300, host `127.0.0.1`, and a store cap of 1000
  - And the BFF loads a valid `RECEIVER_URL` and read token with port 3400 and no CORS origin
- [ ] AC-2: Bad settings name the variable
  - Given one bad value at a time
  - And the cases are a missing signing secret, `bearer` with no token, a read token of 20 characters, a cap of 0, and `RECEIVER_URL` `ftp://x`
  - When the service starts
  - Then it exits with code 1, and the error names the variable and holds no secret value
- [ ] AC-3: Health on both services
  - Given a running receiver and a running BFF
  - When a client calls `GET /health` on each with no auth
  - Then each reply is 200 with `{ "status": "ok" }`

## Dependencies

- None.
