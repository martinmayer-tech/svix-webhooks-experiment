---
title: "Requirement: REQ-2404 - Endpoint control on the page"
summary: "The portal page changes an endpoint, shows and rotates its secret, and turns it on."
status: "active"
version: "0.23.0"
---
# Requirement: REQ-2404 - Endpoint control on the page

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I do all of this on the portal page, so that I need no API client.

## Functional Requirements

- The registration form also changes an endpoint, and starts with its present values.
- The page shows the signing secret only after a click.
- The page says that events of the time off never arrive.

## Acceptance Criteria

- [ ] AC-1: Change
  - Given a signed-in partner with an endpoint
  - When the partner changes its URL and event types on the page
  - Then the list shows the new values, and the form registers new endpoints again
- [ ] AC-2: Secret
  - Given a signed-in partner with an endpoint
  - When the partner opens the signing secret and rotates it
  - Then the page shows the new secret and says that the old one works for 24 hours
- [ ] AC-3: Turn on
  - Given a disabled endpoint
  - When the partner clicks **Turn on**
  - Then the mark goes away
