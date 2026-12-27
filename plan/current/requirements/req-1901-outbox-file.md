---
title: "Requirement: REQ-1901 - Outbox file"
summary: "core-api keeps each waiting event in a local file."
status: "active"
version: "0.18.0"
---
# Requirement: REQ-1901 - Outbox file

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I know that each accepted write has its event on disk, so that a crash loses none.

## Functional Requirements

- `EVENT_OUTBOX_FILE` names the file. `EVENTS_PUBLISHER=eventbridge` needs it.
- `enqueue` appends the event and its trace header before the route answers.
- A sent or dropped event gets a done line. With no event waiting, the file goes to zero bytes.
- Only the owner can read the file.

## Acceptance Criteria

- [ ] AC-1: Write and clean-up
  - Given an outbox with a file
  - When an event joins and the bus accepts it
  - Then the file holds the event until then, and zero bytes after it
  - And past the size limit, the file keeps the waiting events only
- [ ] AC-2: Setting
  - Given `EVENTS_PUBLISHER=eventbridge`
  - When `EVENT_OUTBOX_FILE` is missing, or names a folder or a file that `core-api` cannot write
  - Then the start stops with a line that names the setting and holds no path
- [ ] AC-3: Disk fault
  - Given a disk that refuses a write
  - When an event joins
  - Then the request succeeds, the event still goes out, and one error line names the fault
  - And the file holds every waiting event again once the disk works
