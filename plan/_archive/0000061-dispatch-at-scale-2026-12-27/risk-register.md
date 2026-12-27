---
title: "Risk Register - Dispatch delay by partner count"
summary: "Risks specific to the dispatch delay."
status: "active"
version: "0.19.0"
---
# Risk Register - Dispatch delay by partner count

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000061-dispatch-at-scale
**Version:** 0.19.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The load spec fails on a slow CI host | low | medium | Its load needs a third of the measured rate | open |
| R-002 | operational | The clean-up deletes an application that a person made during a test run | low | medium | The docs say so, and the helper keeps every older application | open |
| R-003 | operational | More calls in flight overload a small Svix server | low | medium | The setting goes down to 1. A failed call returns through SQS | open |
| R-004 | technical | A batch outlasts the visibility timeout, so two receives send the same events | low | low | Svix refuses the repeat with 409. The docs give the time of a batch | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | A partner sees at most a few events a second | medium | The delay grows past 2 s | open |
