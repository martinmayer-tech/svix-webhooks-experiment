---
title: "Requirement: REQ-2301 - Delivery log"
summary: "A partner reads the attempts of its own endpoint, with status, response, and event type."
status: "active"
version: "0.22.0"
---
# Requirement: REQ-2301 - Delivery log

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Source:** US-001
**Priority:** must-have

## User Story

As a partner, I read each delivery attempt and its response, so that I find a failed delivery alone.

## Functional Requirements

- Each attempt holds its status, HTTP status code, response text, duration, trigger, time, message id, event id, and event type.
- The response text holds at most 1,000 characters.
- A page holds 20 attempts by default and 50 at most. `status` keeps the failed or the delivered ones.

## Acceptance Criteria

- [x] AC-1: Read
  - Given an endpoint with one failed and one delivered attempt
  - When its partner lists the attempts
  - Then the newest comes first, with every field, and `status` filters them
- [x] AC-2: Pages
  - Given more attempts than one page
  - When the partner follows `nextCursor`
  - Then each attempt shows once, and the last page has no cursor
- [x] AC-3: Foreign
  - Given the endpoint id of another partner
  - When a partner calls each delivery route with it
  - Then each reply is 404, and Svix sends nothing
