---
title: "Requirement: REQ-2902 - True delivery"
summary: "A 409 from Svix leads to a check, and a forgotten message goes out."
status: "active"
version: "0.28.0"
---
# Requirement: REQ-2902 - True delivery

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I get each event even when Svix stops in the middle of it.

## Functional Requirements

- The dispatcher checks each 409 against the state of the message at each endpoint.
- The normal path makes no more calls than before.
- One log line counts the messages that the dispatcher sent again.

## Acceptance Criteria

- [ ] AC-1: Forgotten message
  - Given a stored message with no try after a minute, or with a next try over 5 minutes late
  - When the dispatcher gets a 409
  - Then it asks Svix once to resend it to each endpoint that needs it
- [ ] AC-2: Young message
  - Given a stored message with no try, and under a minute old
  - When the dispatcher gets a 409
  - Then the event stays on the queue
- [ ] AC-3: Finished message
  - Given a message with a success, a coming try, or no automatic try left at each endpoint
  - When the dispatcher gets a 409
  - Then it sends nothing and deletes the event
- [ ] AC-4: Other endpoints
  - Given an endpoint that is off, is younger than the message, or does not take the type
  - When the dispatcher gets a 409
  - Then it asks for no resend there
