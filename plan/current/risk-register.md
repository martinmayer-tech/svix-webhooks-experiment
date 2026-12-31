---
title: "Risk Register - Delivery log and replay"
summary: "Risks specific to the delivery log and replay."
status: "active"
version: "0.22.0"
---
# Risk Register - Delivery log and replay

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000064-delivery-log-and-replay
**Version:** 0.22.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A response text shows a partner what a host inside the network answered | low | high | The portal host check and the Svix subnet blocklist refuse such a host | open |
| R-002 | operational | A partner replays again and again, and slows Svix for all | medium | medium | One replay a minute for each endpoint | open |
| R-003 | technical | A partner mistakes a test event for a real one | medium | low | Each example has a fixed id and the name Example | open |
| R-005 | operational | A replay to a broken receiver ends the automatic retries of many events | medium | high | A replay needs a newest attempt that arrived | mitigated |
| R-004 | technical | An example breaks its schema after a later change | medium | low | A test validates each example | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | Svix keeps attempts for at least 14 days | medium | The log is shorter, and a replay reaches fewer events | open |
