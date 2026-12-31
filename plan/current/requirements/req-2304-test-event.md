---
title: "Requirement: REQ-2304 - Test event"
summary: "A partner sends a test event that passes the schema check of its receiver."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2304 - Test event

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I send a test event to one endpoint, so that I check it before real events arrive.

## Functional Requirements

- Each event schema holds one example that passes the schema.
- A test event goes to one endpoint only.

## Acceptance Criteria

- [ ] AC-1: Examples
  - Given each of the 11 event schemas
  - When the validator reads its example
  - Then the example passes
- [ ] AC-2: Send
  - Given two endpoints of one partner
  - When the partner sends a test event to the first
  - Then only the first gets it
- [ ] AC-3: Not subscribed
  - Given an endpoint that takes product events only
  - When the partner asks for an order test event
  - Then the reply is 400 that names `eventType`
