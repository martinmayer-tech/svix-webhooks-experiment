---
title: "Requirement: REQ-2702 - Alarms and a dashboard"
summary: "An operator gets an email when events stop, wait, or get lost, and sees the whole system on one page."
status: "active"
version: "0.26.0"
---
# Requirement: REQ-2702 - Alarms and a dashboard

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Source:** US-001, US-002
**Priority:** must-have

## User Story

As an operator, I get an email when events stop, get lost, or wait too long, so that I act before the partner asks.

## Functional Requirements

- Each alarm sends an email when it starts and when it ends.
- Alarms watch the two queues, the health of each task, server errors, the Svix stores, and the memory of the tasks.
- Log metrics count lost events, failed calls to the bus, and lost traces.
- One dashboard shows the alarms, the flow of events, the requests, and the last error lines.

## Acceptance Criteria

- [ ] AC-1: Alarms
  - Given the templates
  - When a test reads each alarm
  - Then it watches a resource of the stack, and it sends an email at its start and its end
- [ ] AC-2: Log lines
  - Given the real output of the containers
  - When the log filters read it
  - Then a healthy run counts no fault, and each fault counts under its own metric
- [ ] AC-3: Dashboard
  - Given the dashboard
  - When a test reads it
  - Then it shows every alarm and every log metric
