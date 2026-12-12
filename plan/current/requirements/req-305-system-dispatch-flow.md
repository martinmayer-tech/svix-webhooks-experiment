---
title: "Requirement: REQ-305 - System dispatch flow"
summary: "Playwright tests drive core-api writes through a fake EventBridge and SQS into a real Svix server."
status: "active"
version: "0.4.0"
---
# Requirement: REQ-305 - System dispatch flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Source:** US-004
**Priority:** must-have

## User Story

As a developer, I run the dispatcher with a local Svix server and no AWS access, so that CI proves the flow.

## Functional Requirements

- A test-only fake speaks the EventBridge `PutEvents` and SQS `ReceiveMessage`, `DeleteMessage`, and `SendMessage` JSON protocols.
- The fake turns each `PutEvents` entry with `Source` `core-api` into an EventBridge event body on its queue, like a rule with an SQS target.
- The fake hides a received message for a visibility timeout of 2 s, then returns it if nobody deletes it.
- The Playwright config starts the fake, `core-api` with the publisher on, and the dispatcher.
- A real Svix server v1.105.0 runs with PostgreSQL 16. The tests read `SVIX_SERVER_URL` and `SVIX_JWT_SECRET` and sign their own token.
- CI runs PostgreSQL and Svix server as service containers.

## Acceptance Criteria

- [ ] AC-1: Event types in Svix
  - Given a started dispatcher
  - When a test lists event types in Svix
  - Then all 11 types exist, each with a schema
- [ ] AC-2: Write to webhook
  - Given 2 Svix applications made by the test
  - When the test runs each of the 11 `core-api` writes
  - Then each application lists one message of each type, and its `eventId` matches the event id
  - And a message sent again through the fake queue creates no second message
- [ ] AC-3: Dispatch delay
  - Given 1 Svix application
  - When the test queues 50 events through the fake
  - Then the p95 time from enqueue to the Svix message is under 2 s

## Dependencies

- REQ-301 to REQ-304. `core-api` from 0000020.
