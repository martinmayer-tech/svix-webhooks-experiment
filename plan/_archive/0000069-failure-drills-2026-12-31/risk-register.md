---
title: "Risk Register - Failure drills"
summary: "Risks of the repair, the archive, and the drill."
status: "active"
version: "0.28.0"
---
# Risk Register - Failure drills

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000069-failure-drills
**Version:** 0.28.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | The repair resends a message that still waits in a slow queue | medium | low | The `svix-id` stays the same, and the developer page asks for a check of it | open |
| R-002 | technical | A resend that the partner refuses gets no automatic try | low | medium | The delivery log shows it, and the partner can replay | open |
| R-003 | operational | The queue store fails and nobody replays the archive | low | high | The operations guide ties the replay to the fault | open |
| R-004 | technical | The drill is too heavy for the CI runner | medium | low | The partner count is a setting | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The cloud machine is larger than the AWS tasks | high | The capacity on AWS is lower than the docs say. The docs name the machine | open |
