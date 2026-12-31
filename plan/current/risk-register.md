---
title: "Risk Register - Endpoint control"
summary: "Risks specific to endpoint control."
status: "active"
version: "0.23.0"
---
# Risk Register - Endpoint control

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000065-endpoint-control
**Version:** 0.23.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A stolen partner token reads a stored auth secret through a URL change | low | high | A new URL needs the auth again (ADR-0057) | mitigated |
| R-002 | security | A stolen partner token moves an endpoint and reads later events | low | high | The operator reissues the token (ADR-0051) | open |
| R-003 | operational | A partner expects the events of the time off after a turn-on | medium | medium | The page and the contract say that they never arrive | open |
| R-004 | technical | The header write lands and the URL write fails, so the old URL gets the new secret | low | medium | The partner sends the change again, and Svix retries each refused delivery | open |
| R-005 | technical | Svix turns an endpoint off again soon after a turn-on, since a probe could not prove its rule | medium | low | The partner fixes the receiver first and sends a test event | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix signs with the old key for 24 hours after a rotation | medium | A slow partner refuses deliveries | open |
