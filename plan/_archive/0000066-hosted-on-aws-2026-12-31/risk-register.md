---
title: "Risk Register - Production images"
summary: "Risks specific to the production images."
status: "active"
version: "0.24.0"
---
# Risk Register - Production images

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000066-hosted-on-aws
**Version:** 0.24.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | An operator lists too wide a range, so a caller forges its address | low | medium | The start refuses a range wider than /8, and the docs name the balancer subnets | open |
| R-002 | technical | A bundle misses a file that the source start finds | medium | high | REQ-2501 AC-1 starts each bundle and compares its files | closed |
| R-003 | security | An image holds a secret from the working folder | low | high | The build context is the built folder only, and REQ-2501 AC-2 lists it | closed |
| R-004 | operational | Two containers of `core-api` or the portal run at once and split the state | medium | high | The docs say to run one of each. Row 26 sets it in the template | open |
| R-005 | security | A base image falls behind on fixes | medium | medium | A digest pins it, and the docs say when to renew it | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | The balancer adds the caller address at the right end of `X-Forwarded-For` | low | Callers share a count again | open |
