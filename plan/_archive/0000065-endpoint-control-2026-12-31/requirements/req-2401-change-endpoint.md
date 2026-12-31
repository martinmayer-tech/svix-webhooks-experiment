---
title: "Requirement: REQ-2401 - Change an endpoint"
summary: "A partner changes the URL, description, event types, and auth of an endpoint in one call."
status: "active"
version: "0.23.0"
---
# Requirement: REQ-2401 - Change an endpoint

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I change the URL, description, and event types of an endpoint, so that I move my receiver with no new registration.

## Functional Requirements

- Each field is optional, and a field that the body leaves out stays as it is.
- Each field follows the rules of a registration.
- `eventTypes: null` means every event type.

## Acceptance Criteria

- [ ] AC-1: Changed
  - Given an endpoint of the partner
  - When the partner changes one field
  - Then the reply and the next read show the change, and each other field stays
- [ ] AC-2: Refused
  - Given a private host, an empty body, an unknown field, or an endpoint of another partner
  - When the partner sends the change
  - Then the reply is 400 or 404, and Svix keeps the endpoint as it was
- [ ] AC-3: No secret leaks
  - Given an endpoint with a stored auth header
  - When the partner sends a new URL
  - Then the reply is 400 unless the body holds `auth`, and the new URL never gets the old header
