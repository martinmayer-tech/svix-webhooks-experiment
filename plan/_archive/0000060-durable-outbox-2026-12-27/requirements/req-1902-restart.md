---
title: "Requirement: REQ-1902 - Restart"
summary: "A start sends the events that the last process left."
status: "active"
version: "0.18.0"
---
# Requirement: REQ-1902 - Restart

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I still get the events that waited when `core-api` stopped, so that I miss no change.

## Functional Requirements

- The start queues each event with no done line, in its first order and with its trace header.
- A damaged line costs that line only. `core-api` keeps a copy of a damaged file.
- A second process on the same file does not start.

## Acceptance Criteria

- [x] AC-1: Crash
  - Given a bus that refuses each call, and writes with a 2xx answer
  - When `core-api` gets `SIGKILL`, the bus comes back, and `core-api` starts again
  - Then the bus gets the event of every answered write, in write order
- [x] AC-2: Damage
  - Given a file with a damaged line and a torn last line
  - When `core-api` starts
  - Then it sends every other event, logs the count of damaged lines, and keeps a copy of the file
- [x] AC-3: Second process
  - Given a running `core-api`
  - When a second one starts on the same file
  - Then the second one stops with a line that names the setting
  - And a start after a `SIGKILL` succeeds
