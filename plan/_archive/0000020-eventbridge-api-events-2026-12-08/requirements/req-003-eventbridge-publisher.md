---
title: "Requirement: REQ-003 - EventBridge publisher"
summary: "An in-process outbox drains to EventBridge in batches of 10, with retry and backoff."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-003 - EventBridge publisher

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-003
**Priority:** must-have

## User Story

As the platform, I send each event to an EventBridge bus and retry a failure, so that a short outage loses no event.

## Functional Requirements

- An in-memory outbox in `core-api` holds events in write order. A route never awaits it.
- A drainer takes up to 10 events per `PutEvents` call. Each entry has `Source` `core-api`, `DetailType` set to the event type, `EventBusName` from the settings, and `Detail` as JSON text.
- If a call throws or times out, the drainer retries every entry of that batch.
- If the response has `FailedEntryCount` above 0, the drainer retries only the entries with an `ErrorCode`.
- A retry waits 200 ms, then doubles the wait each time. An event gets at most 5 tries in all.
- After the fifth failed try, the drainer logs the event `id` and `type` at error level and drops the event.
- Each batch logs one line at info level with the counts sent and failed. No log line holds a `Detail` body.
- `app.close()` drains the outbox once more before it returns, with a 2 s limit.
- Each `PutEvents` call has a 5 s timeout.
- The outbox holds at most 10,000 events. A full outbox drops the oldest event and logs its `id` and `type` at error level.

## Acceptance Criteria

- [ ] AC-1: Batches of 10
  - Given a fake EventBridge client and 23 queued events
  - When the drainer runs
  - Then it makes 3 calls of 10, 10, and 3 entries, in write order, each with `Source` `core-api` and the event type as `DetailType`
- [ ] AC-2: Retry with backoff
  - Given a fake client that throws on the first call and fails one entry on the second
  - When the drainer runs on 2 events
  - Then the calls carry 2, 2, and 1 entries, the waits are 200 ms and 400 ms, and the drainer sends both events
  - And a client that always fails gives 5 tries, then one error log line that names the event id and type
- [ ] AC-3: No body in the logs
  - Given a `customer.created` event with a fake email
  - When the drainer sends it and the client fails it 5 times
  - Then no log line holds the email or the customer name

## Dependencies

- REQ-001 for the event shape. REQ-004 for the bus name and client settings.
