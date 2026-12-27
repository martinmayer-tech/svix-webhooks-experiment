---
title: "Risk Register - TLS on every reachable service"
summary: "Risks specific to TLS in each service."
status: "active"
version: "0.17.0"
---
# Risk Register - TLS on every reachable service

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Version:** 0.17.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | operational | A running set-up with a non-loopback `HOST` stops at its next start | high | low | The error names both settings. The docs and the Mac guide set them | open |
| R-002 | technical | A TCP socket that never starts TLS holds a stop past 8 s | high | medium | The stop rule closes it. A test holds such a socket | open |
| R-003 | operational | A certificate expires while the service runs | medium | high | The start line logs the end date, and `SIGHUP` renews it | open |
| R-004 | security | An error or a log line holds the key or its path | low | high | Each error names the setting only. A test reads each one | open |
| R-005 | technical | The six copies of the rule drift apart | medium | medium | A unit test compares them | open |
| R-006 | operational | `HOST=localhost` binds two addresses, and a reload renews only the first | low | low | The docs advise `127.0.0.1` or a restart | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | An operator has a certificate from some authority | medium | The service stays on loopback | open |
| A-002 | A proxy that ends TLS can speak TLS to the service | medium | The proxy must run on the same host | open |
