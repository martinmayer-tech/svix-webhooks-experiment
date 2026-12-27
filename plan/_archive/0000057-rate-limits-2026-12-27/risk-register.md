---
title: "Risk Register - Rate limits on the public APIs"
summary: "Risks specific to the rate limits."
status: "active"
version: "0.15.0"
---
# Risk Register - Rate limits on the public APIs

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000057-rate-limits
**Version:** 0.15.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | Callers behind one shared address share a failure count, so one of them can lock out the rest | low | medium | The window is 60 s, and `AUTH_FAILURES_PER_MINUTE` can rise | open |
| R-002 | security | A flood of new addresses fills the store and pushes out a blocked caller | low | medium | The store holds 10,000 callers and drops ended windows first. IPv6 counts by /64 | open |
| R-003 | technical | A system test trips a default limit and fails at random | medium | medium | A suite that sends more sets its own limit in its config | open |
| R-004 | technical | The four copies of the module drift apart | low | medium | A unit test compares the four files | open |
| R-005 | security | Portal tries in flight at once pass the failure limit | medium | low | The address limit bounds them at 600 a minute | open |
| R-006 | security | A flood of refused deliveries reaches the receiver with no limit | low | medium | Each one costs one hash. The body cap is 256 KiB. A limit by address would let one partner block the events of another | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | One instance of each service runs | medium | The real limit grows with the instance count | open |
| A-002 | No proxy sits in front of a service | medium | All callers share one count | open |
