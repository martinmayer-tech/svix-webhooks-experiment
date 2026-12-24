---
title: "Requirement: REQ-1202 - core-api oversized event"
summary: "The core-api outbox drops an event whose entry passes 262,144 bytes before it batches, and logs it once."
status: "active"
version: "0.11.0"
---
# Requirement: REQ-1202 - core-api oversized event

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I see one log line for an event too large for EventBridge, so that no futile retry runs.

## Functional Requirements

- This requirement fixes backlog item S-004 of entry 0000052.
- The outbox measures each event's entry with `entrySize` when the event arrives in `enqueue`.
- An entry over `MAX_REQUEST_BYTES`, 262,144 bytes, never joins the queue. An entry of exactly 262,144 bytes still joins it.
- The outbox logs the dropped event once at error level with the message `event dropped, entry over 262144 bytes`. The line holds `eventId`, `eventType`, and `size`, never the entry body.
- The publish span of the dropped event ends with an error, as for any other dropped event.
- No `PutEvents` call carries the dropped entry. The drain sends the other events in write order.
- The dropped event does not count against the outbox capacity.
- The HTTP write that raised the event keeps its reply, as REQ-002 sets.
- The unit test lives at `src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts`.

## Acceptance Criteria

- [ ] AC-1: An oversized entry drops at once
  - Given an outbox on a size-checking fake client with `maxTries` 5 and a captured log
  - When the test enqueues one event whose entry counts 262,145 bytes, and the outbox flushes
  - Then the fake records 0 calls
  - And the log holds exactly one error line with the event's `eventId`, `eventType`, and a `size` of 262145
- [ ] AC-2: The other events still publish
  - Given the same outbox
  - When the test enqueues a small event, the oversized event, and a second small event, and the outbox flushes
  - Then the fake records one call with the two small entries in write order
  - And no log line holds the oversized entry's `Detail` text
- [ ] AC-3: An entry at the limit still sends
  - Given the same outbox
  - When the test enqueues one event whose entry counts exactly 262,144 bytes, and the outbox flushes
  - Then the fake records one call that holds it, and the log holds no drop line

## Dependencies

- REQ-003 for the EventBridge publisher and its retry rule.
- REQ-1102 for `entrySize`, `MAX_REQUEST_BYTES`, and the size-checking fake.
