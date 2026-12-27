---
title: "Risk Register - Durable event outbox"
summary: "Risks specific to the outbox file."
status: "active"
version: "0.18.0"
---
# Risk Register - Durable event outbox

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000060-durable-outbox
**Version:** 0.18.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | A power loss loses the last lines of the file | low | medium | The docs state the limit | open |
| R-002 | technical | An event goes out twice after a crash between the call and the done line, or repeats while the bus answers after 5 s | medium | low | Consumers drop repeats by `Detail.id` (ADR-0010) | open |
| R-003 | operational | A running set-up with no `EVENT_OUTBOX_FILE` stops at its next start | high | low | The error names the setting. The docs and the Mac guide set it | open |
| R-004 | security | Another user on the host reads names and emails from the file | low | high | Mode 0600, and the file empties when no event waits | open |
| R-005 | operational | A full disk stops the journal | medium | medium | The event stays in memory, an error line says so, and the journal recovers by itself | open |
| R-006 | technical | A permanent fault, such as a missing bus, blocks the queue for good | medium | medium | Each failed call logs a line. The oldest event drops at 10,000 | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The file sits on a disk that outlives the process | medium | A restart finds no file and loses the events | open |
