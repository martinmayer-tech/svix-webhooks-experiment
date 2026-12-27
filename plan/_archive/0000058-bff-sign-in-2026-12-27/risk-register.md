---
title: "Risk Register - BFF sign-in and host check"
summary: "Risks specific to the BFF sign-in."
status: "active"
version: "0.16.0"
---
# Risk Register - BFF sign-in and host check

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Version:** 0.16.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | A running BFF stops at its next start with no `BFF_SIGN_IN_TOKEN` | high | low | The error names the variable. The docs and the Mac guide set it | open |
| R-002 | security | A late reply shows data after sign-out | medium | high | Sign-out moves every request counter on. A test holds a reply over a sign-out | open |
| R-003 | operational | The allowlist misses a real host name | medium | medium | `BFF_ALLOWED_HOSTS` adds names, and the docs link it to the 421 | open |
| R-004 | security | The token reaches a log line, a URL, or browser storage | low | high | The log redacts the header. The form has no `name` and no action. A system test reads each place | open |
| R-005 | security | Tries in flight pass the failure limit | low | low | The check has no wait between the read and the count | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | People at one partner may share one token | medium | The partner needs named users | open |
| A-002 | The token crosses loopback only until row 18 adds TLS | medium | A network reader could take the token | open |
