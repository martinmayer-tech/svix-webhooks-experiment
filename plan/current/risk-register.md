---
title: "Risk Register - Operations"
summary: "Risks specific to operations."
status: "active"
version: "0.26.0"
---
# Risk Register - Operations

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000067-operations
**Version:** 0.26.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | A metric name or dimension is wrong, so an alarm stays silent | medium | high | The guide checks each alarm for data after the first deploy | open |
| R-002 | technical | A log message changes, so its filter matches nothing | medium | high | A unit test compares each filter with the source | open |
| R-003 | operational | The operator never confirms the email address | medium | high | The guide confirms it and sends a test alarm | open |
| R-004 | technical | The AWS move command refuses the dead letters that EventBridge wrote | low | medium | The guide shows the reason of a failed move, and the queue keeps the events for 14 days | open |
| R-005 | security | A proxy on the same host that hides itself makes each caller look local | low | low | The balancer always sends `X-Forwarded-For` | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The operator has an email address that takes AWS notices | low | Nobody hears an alarm | open |
