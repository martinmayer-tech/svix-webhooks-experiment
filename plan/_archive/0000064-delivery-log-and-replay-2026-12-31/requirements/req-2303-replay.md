---
title: "Requirement: REQ-2303 - Replay from a date"
summary: "A partner replays the failed messages of one endpoint from a date."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2303 - Replay from a date

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I send every failed event since a date again, so that I repair an outage in one step.

## Functional Requirements

- `since` lies in the past, at most 14 days back.
- One endpoint takes one replay a minute, so a partner cannot flood Svix. One partner takes five.
- The newest attempt at the endpoint must have arrived. Otherwise the reply is 409, because a failed replay ends the automatic retries in Svix.

## Acceptance Criteria

- [x] AC-1: Failed only
  - Given one failed and one delivered message since the date
  - When the partner replays
  - Then the endpoint gets the failed one only
- [x] AC-2: Bad date
  - Given a date in the future, over 14 days old, or in no date form
  - When the partner replays
  - Then the reply is 400 that names `since`
- [x] AC-3: Too often
  - Given a replay in the last minute
  - When the partner replays again
  - Then the reply is 429 with `Retry-After`
