---
title: "Risk Register - Partner data isolation"
summary: "Risks specific to partner data isolation."
status: "active"
version: "0.21.0"
---
# Risk Register - Partner data isolation

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000063-partner-data-isolation
**Version:** 0.21.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | An operator types a wrong partner id, so the events reach nobody | medium | medium | One error line for each event | open |
| R-002 | technical | A client that sends no `partnerId` gets 400 after the upgrade | high | low | The error names the field, and the changelog names the change | open |
| R-003 | operational | An event from before the upgrade names no partner, so the dispatcher refuses it | medium | medium | The upgrade notes say to empty the outbox and the queue first | open |
| R-004 | security | One route forgets the partner limit | low | high | A test runs every customer and order route with a foreign id | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The catalogue is the same for every partner | medium | A partner sees product events that it should not | open |
