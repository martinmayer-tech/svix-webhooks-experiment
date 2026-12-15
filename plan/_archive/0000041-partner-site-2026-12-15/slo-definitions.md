# SLO Definitions - Partner site

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0

> The target comes from NFR-001 in the execution plan. The proof measures it in one system test run, not over a rolling window.

## Service Level Objectives

| SLO ID | Service / Component | SLI (what is measured) | Target | Window | Error Budget |
|--------|-------------------|----------------------|--------|--------|-------------|
| SLO-001 | partner-site with partner-bff and partner-receiver | Proportion of page loads that render 20 rows under 1 s with 1000 events stored | 95% | one run of 20 Chromium loads | 5% = 1 load per run |

## SLI Definitions

| SLI ID | Name | Measurement Method | Data Source | Good Event Definition | Valid Event Definition |
|--------|------|-------------------|-------------|----------------------|----------------------|
| SLI-001 | Page load time | Time from the start of `page.goto` to 20 rendered rows | The REQ-605 system test | Time under 1 s | Each of the 20 page loads the test runs |

## Error Budget Policy

| Condition | Action |
|-----------|--------|
| Budget remaining > 50% | Normal development velocity |
| Budget remaining 25-50% | Prioritise reliability work |
| Budget remaining < 25% | Freeze non-critical changes, focus on reliability |
| Budget exhausted | All engineering effort goes to reliability until budget recovers |

## Burn Rate Alerts

| Alert | Burn Rate | Window | Severity |
|-------|-----------|--------|----------|
| Fast burn | not applicable | No production traffic. Row 8 adds tracing | none |
| Slow burn | not applicable | No production traffic. Row 8 adds tracing | none |
