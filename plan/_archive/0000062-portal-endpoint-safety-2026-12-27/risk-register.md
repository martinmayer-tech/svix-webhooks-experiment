---
title: "Risk Register - Portal endpoint safety"
summary: "Risks specific to portal endpoint safety."
status: "active"
version: "0.20.0"
---
# Risk Register - Portal endpoint safety

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000062-portal-endpoint-safety
**Version:** 0.20.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A name changes its address after the check | medium | medium | Svix tests the address again at each send | open |
| R-002 | operational | A run that sets `PORTAL_ALLOW_HTTP` alone refuses loopback | medium | low | The guide and each test config set both switches | open |
| R-003 | operational | A DNS fault refuses a good URL | low | low | The partner repeats the call. The message names the host | open |
| R-004 | security | The old token still works after a reissue whose second write failed | low | medium | The reply says so in `oldTokenRevoked`, and a log line names the partner | open |
| R-005 | technical | The undo cap leaves a leftover endpoint during a long outage | low | low | One log line names the partner for each | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The portal can reach a DNS server that knows public names | medium | Each registration gets 400 | open |
