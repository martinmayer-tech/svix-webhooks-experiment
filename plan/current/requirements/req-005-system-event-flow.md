---
title: "Requirement: REQ-005 - System event flow"
summary: "A Playwright system test reads the events that core-api sends to a local fake EventBridge endpoint."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-005 - System event flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-003
**Priority:** must-have

## User Story

As the platform, I send each event to an EventBridge bus and retry a failure, so that a short outage loses no event.

## Functional Requirements

- A test-only fake EventBridge server lives in `src/core-api/tests/system/fake-eventbridge.ts`. It speaks the `AWSEvents.PutEvents` JSON 1.1 protocol on `127.0.0.1`.
- The fake records each entry and offers `GET /_events` and `DELETE /_events` for the tests. It can fail the next N calls with HTTP 500 for the retry test.
- `playwright.config.ts` starts the fake and `core-api` with `EVENTS_PUBLISHER=eventbridge`, a test bus name, `AWS_REGION=eu-west-2`, dummy static credentials, and `EVENTBRIDGE_ENDPOINT` at the fake.
- The existing system tests keep passing with the publisher on.
- A latency test repeats NFR-001 of 0000019 with the publisher on. An event delay test measures write to arrival at the fake.

## Acceptance Criteria

- [ ] AC-1: Events reach the bus
  - Given `core-api` with the publisher on and an empty fake
  - When the test runs each of the 11 writes through HTTP
  - Then within 2 s the fake holds 11 entries with `Source` `core-api`, and each `Detail` passes `validateEvent`
- [ ] AC-2: Outage then recovery
  - Given the fake set to fail the next 2 calls
  - When the test places an order
  - Then the response is 201 in under 100 ms, and the fake later records one `order.created` entry
- [ ] AC-3: Latency and delay
  - Given the publisher on
  - When the test makes 200 sequential 3-line order creates, then 100 more writes
  - Then create p95 is under 100 ms, and write-to-arrival p95 is under 2 s

## Dependencies

- REQ-002, REQ-003, and REQ-004.
