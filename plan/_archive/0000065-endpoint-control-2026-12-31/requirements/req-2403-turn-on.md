---
title: "Requirement: REQ-2403 - Turn an endpoint on"
summary: "A partner turns a disabled endpoint back on."
status: "active"
version: "0.23.0"
---
# Requirement: REQ-2403 - Turn an endpoint on

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Source:** US-003
**Priority:** must-have

## User Story

As a partner, I turn a disabled endpoint back on, so that its webhooks start again.

## Functional Requirements

- An endpoint that is on already stays on, and the reply is the same.
- The portal checks the stored URL and the auth header first.

## Acceptance Criteria

- [ ] AC-1: On
  - Given a disabled endpoint
  - When the partner turns it on
  - Then the reply shows `disabled: false`, and the next event arrives
- [ ] AC-2: Refused
  - Given a disabled endpoint with a URL that breaks the host rules, or with no stored auth header
  - When the partner turns it on
  - Then the reply is 409 and says what to change, and the endpoint stays off
- [ ] AC-3: Another partner
  - Given an endpoint of another partner
  - When the partner turns it on
  - Then the reply is 404, and the endpoint stays off
