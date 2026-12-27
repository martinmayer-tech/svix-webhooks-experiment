---
title: "Requirement: REQ-2104 - Disabled mark"
summary: "Each endpoint view says whether the endpoint is disabled."
status: "active"
version: "0.20.0"
---
# Requirement: REQ-2104 - Disabled mark

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Source:** US-004
**Priority:** must-have

## User Story

As a partner, I see which of my endpoints get no webhooks, so that I can replace them.

## Functional Requirements

- Each endpoint view holds `disabled`.
- The page marks a disabled endpoint in its list.

## Acceptance Criteria

- [x] AC-1: View
  - Given one enabled and one disabled endpoint
  - When the partner lists them
  - Then `disabled` is false for the first and true for the second
- [x] AC-2: Page
  - Given a disabled endpoint
  - When the partner opens the page
  - Then its line says that it gets no webhooks
