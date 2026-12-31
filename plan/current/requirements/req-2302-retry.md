---
title: "Requirement: REQ-2302 - Retry"
summary: "A partner sends one message to one endpoint again."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2302 - Retry

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-002
**Priority:** must-have

## User Story

As a partner, I send one event again, so that I repair one failed delivery.

## Functional Requirements

- A retry works for a failed and for a delivered message.
- A disabled endpoint gets no webhooks, so the portal refuses the retry.

## Acceptance Criteria

- [ ] AC-1: Again
  - Given a message whose attempt failed
  - When the partner retries it
  - Then the endpoint gets it again with the same `svix-id`, and the log shows a manual attempt
- [ ] AC-2: Refused
  - Given a disabled endpoint, or an unknown message id
  - When the partner retries
  - Then the reply is 409 or 404, and Svix sends nothing
