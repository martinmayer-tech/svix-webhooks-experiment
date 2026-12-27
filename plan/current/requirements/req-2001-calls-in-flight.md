---
title: "Requirement: REQ-2001 - Calls in flight"
summary: "A setting caps the Svix calls that run at once."
status: "active"
version: "0.19.0"
---
# Requirement: REQ-2001 - Calls in flight

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I can set how many Svix calls run at once, so that a distant Svix server does not slow each webhook.

## Functional Requirements

- `SVIX_MAX_IN_FLIGHT` takes a whole number from 1 to 256. The default is 32.
- The sender never keeps more calls open than that.

## Acceptance Criteria

- [ ] AC-1: Cap
  - Given a limit of 5 and 40 calls to make
  - When the sender runs
  - Then it reaches 5 calls in flight and never 6
- [ ] AC-2: Setting
  - Given a value of `0`, `257`, `1.5`, or a word
  - When the dispatcher starts
  - Then the start stops with a line that names the setting and its range
