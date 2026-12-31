---
title: "Requirement: REQ-2803 - First verified webhook"
summary: "The steps of the page alone lead to a verified webhook within 15 minutes."
status: "active"
version: "0.27.0"
---
# Requirement: REQ-2803 - First verified webhook

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Source:** US-001, US-004
**Priority:** must-have

## User Story

As a partner developer, I follow one page to my first verified webhook, so that I need no help from the operator.

## Functional Requirements

- The quick start leads from a token to a verified test event.
- The page names the cause and the repair of each common fault.
- The operations guide leads an operator through the invite of a partner with its own receiver.

## Acceptance Criteria

- [ ] AC-1: Quick start
  - Given a new partner on a real Svix server
  - When a test follows the steps with each sample
  - Then the sample reports a right signature, and the delivery log shows `delivered`
- [ ] AC-2: Wrong secret
  - Given a sample with the secret of another endpoint
  - When the partner sends a test event
  - Then the log shows 401, and the page names the repair
- [ ] AC-3: Time
  - Given a fresh agent with the token and the page only
  - When it follows the page
  - Then it reaches a verified webhook within 15 minutes
