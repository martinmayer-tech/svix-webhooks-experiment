# SLO Definitions - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

> The one target comes from NFR-001 in the execution plan. The proof measures it in a system test, not over a rolling window.

## Service Level Objectives

| SLO ID | Service / Component | SLI (what is measured) | Target | Window | Error Budget |
|--------|-------------------|----------------------|--------|--------|-------------|
| SLO-001 | webhook-dispatcher | Proportion of events whose Svix message exists under 2 s after enqueue | 95% | one run of 50 events | 5% = 2 events per run |

## SLI Definitions

| SLI ID | Name | Measurement Method | Data Source | Good Event Definition | Valid Event Definition |
|--------|------|-------------------|-------------|----------------------|----------------------|
| SLI-001 | Dispatch delay | Enqueue time at the fake against the Svix message `timestamp` | The fake queue and the Svix message list | Delay under 2 s | Each event the test queues |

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
