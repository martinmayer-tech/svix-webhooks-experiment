---
title: "Risk Register - Partner kit"
summary: "Risks specific to the partner kit."
status: "active"
version: "0.27.0"
---
# Risk Register - Partner kit

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Version:** 0.27.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | A partner runs a sample in production, and a restart forgets the ids it saw | high | medium | The page and each sample name what to replace | open |
| R-002 | operational | A Svix upgrade changes the retry times, and the page stays the same | low | medium | The portal quirks name the settings beside the version | open |
| R-003 | operational | A quick tunnel exposes the partner's computer | medium | low | The samples answer one path, and the page says to stop the tunnel | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | A partner can give its receiver a public HTTPS address | medium | The quick start stops at that step | open |
