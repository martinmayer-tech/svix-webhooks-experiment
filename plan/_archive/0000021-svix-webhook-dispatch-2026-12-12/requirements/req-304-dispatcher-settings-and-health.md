---
title: "Requirement: REQ-304 - Dispatcher settings and health"
summary: "The dispatcher reads its settings, stops on a bad value, and serves GET /health."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-304 - Dispatcher settings and health

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-004
**Priority:** must-have

## User Story

As a developer, I run the dispatcher with a local Svix server and no AWS access, so that CI proves the flow.

## Functional Requirements

- The dispatcher reads `SQS_QUEUE_URL`, `AWS_REGION`, `SQS_ENDPOINT`, `SQS_WAIT_SECONDS`, `SVIX_SERVER_URL`, `SVIX_AUTH_TOKEN`, `PORT`, and `HOST`.
- The start needs `SQS_QUEUE_URL`, `AWS_REGION`, `SVIX_SERVER_URL`, and `SVIX_AUTH_TOKEN`.
- `SQS_ENDPOINT` and `SVIX_SERVER_URL` must parse as http or https URLs. `SQS_WAIT_SECONDS` must be a whole number from 0 to 20.
- A missing or bad value stops the start with exit code 1 and a message that names the variable. The message never holds the token value.
- `GET /health` returns 200 with `{ "status": "ok" }` once the event types exist in Svix.
- SIGTERM and SIGINT stop the consumer and close the server.
- The SQS client sets `maxAttempts` 3 and takes credentials from the SDK default chain.

## Acceptance Criteria

- [ ] AC-1: Defaults
  - Given the four required variables only
  - When the settings load
  - Then `SQS_WAIT_SECONDS` is 20, `PORT` is 3100, `HOST` is `127.0.0.1`, and `SQS_ENDPOINT` is unset
- [ ] AC-2: Bad values
  - Given each required variable missing in turn, then `SQS_WAIT_SECONDS` set to `21`, then `SVIX_SERVER_URL` set to `ftp://x`
  - When the settings load
  - Then each load throws an error that names the variable and holds no token value
- [ ] AC-3: Health
  - Given a dispatcher app with a started registry
  - When a client calls `GET /health`
  - Then the response is 200 with `{ "status": "ok" }`

## Dependencies

- REQ-301, REQ-302, and REQ-303 run inside the started process.
