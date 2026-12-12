# SLO Definitions - Partner portal for endpoint registration

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0

> The one target comes from NFR-001 in the execution plan. The proof measures it in a system test, not over a rolling window.

## Service Level Objectives

| SLO ID | Service / Component | SLI (what is measured) | Target | Window | Error Budget |
|--------|-------------------|----------------------|--------|--------|-------------|
| SLO-001 | partner-portal | Proportion of endpoint registrations that finish under 500 ms | 95% | one run of 20 registrations | 5% = 1 registration per run |

## SLI Definitions

| SLI ID | Name | Measurement Method | Data Source | Good Event Definition | Valid Event Definition |
|--------|------|-------------------|-------------|----------------------|----------------------|
| SLI-001 | Registration time | Client time from request to 201 | The REQ-406 system test | Time under 500 ms | Each registration the test sends |

## Error Budget Policy

| Condition | Action |
|-----------|--------|
| Budget remaining > 50% | Normal development velocity |
| Budget remaining 25-50% | Prioritize reliability work |
| Budget remaining < 25% | Freeze non-critical changes, focus on reliability |
| Budget exhausted | All engineering effort goes to reliability until budget recovers |

## Burn Rate Alerts

| Alert | Burn Rate | Window | Severity |
|-------|-----------|--------|----------|
| Fast burn | not applicable | No production traffic. Row 7 adds CloudWatch | none |
| Slow burn | not applicable | No production traffic. Row 7 adds CloudWatch | none |
