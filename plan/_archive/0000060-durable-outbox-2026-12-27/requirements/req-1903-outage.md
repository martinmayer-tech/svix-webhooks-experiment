---
title: "Requirement: REQ-1903 - Outage"
summary: "A bus outage of any length loses no event below the outbox limit."
status: "active"
version: "0.18.0"
---
# Requirement: REQ-1903 - Outage

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Source:** US-003
**Priority:** must-have

## User Story

As an operator, I can lose the bus for an hour and lose no event, so that an AWS fault does not reach partners.

## Functional Requirements

- A `PutEvents` call that fails as a whole uses up no try of its events.
- The wait starts at 200 ms, doubles, and stays at 30 s.
- An entry with `InternalFailure`, `InternalException`, or `ThrottlingException` uses up no try either.
- An entry that the bus refuses for its own fault still drops after 5 tries, and blocks no other entry.

## Acceptance Criteria

- [x] AC-1: Long outage
  - Given a bus that fails 20 calls in a row
  - When it answers again
  - Then every event arrives, and no wait passed 30 s
- [x] AC-2: Refused entry
  - Given a bus that refuses one entry each time
  - When 5 calls carried it
  - Then `core-api` drops it with one error line, and sends the others
- [x] AC-3: Stop during an outage
  - Given events left at a stop
  - When `core-api` closes
  - Then the file holds them, and a log line counts them as kept
