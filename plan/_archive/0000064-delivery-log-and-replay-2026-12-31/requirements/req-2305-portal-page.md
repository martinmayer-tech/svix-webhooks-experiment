---
title: "Requirement: REQ-2305 - Portal page"
summary: "The portal page shows the log, and sends again."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2305 - Portal page

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-005
**Priority:** must-have

## User Story

As a partner, I do all of this on the portal page, so that I need no API client.

## Functional Requirements

- Each endpoint has a button that opens its log.
- The page writes each response as text, so markup never runs.

## Acceptance Criteria

- [x] AC-1: Log
  - Given an endpoint with a failed attempt whose response holds markup
  - When the partner opens the log
  - Then the row shows the status, code, event type, and the markup as text
- [x] AC-2: Actions
  - Given the open log
  - When the partner retries, replays, and sends a test event
  - Then the page confirms each one
