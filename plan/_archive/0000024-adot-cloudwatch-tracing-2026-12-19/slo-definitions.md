# SLO Definitions - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0

> The targets come from NFR-001 and NFR-002 in the execution plan. The proof measures each in one system test run, not over a rolling window. The design sets no availability target, since a collector outage never fails a request.

## Service Level Objectives

| SLO ID | Service / Component | SLI (what is measured) | Target | Window | Error Budget |
|--------|-------------------|----------------------|--------|--------|-------------|
| SLO-001 | core-api with tracing on | Proportion of `GET /api/v1/products/{id}` calls under 100 ms | 95% | one run of 200 sequential calls | 5% = 10 calls per run |
| SLO-002 | tracing export through the ADOT collector | Proportion of product creates whose server span reaches the sink under 5 s | 95% | one run of 20 creates | 5% = 1 create per run |

## SLI Definitions

| SLI ID | Name | Measurement Method | Data Source | Good Event Definition | Valid Event Definition |
|--------|------|-------------------|-------------|----------------------|----------------------|
| SLI-001 | Read latency with tracing on | Time around each `GET` call in the spec | The REQ-805 system test | Time under 100 ms | Each of the 200 calls |
| SLI-002 | Export delay | Sink arrival time of the server span minus the end time of the `core-api` reply | The REQ-805 system test and the test sink | Delay under 5 s | Each of the 20 creates |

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
| Fast burn | not applicable | No production traffic. The system test fails the run instead | none |
| Slow burn | not applicable | No production traffic. The system test fails the run instead | none |
