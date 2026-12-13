# SLO Definitions - Partner receiver and BFF

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0

> The targets come from NFR-001 to NFR-003 in the execution plan. The proof measures them in one system test run, not over a rolling window.

## Service Level Objectives

| SLO ID | Service / Component | SLI (what is measured) | Target | Window | Error Budget |
|--------|-------------------|----------------------|--------|--------|-------------|
| SLO-001 | partner-receiver | Proportion of signed deliveries that get 204 under 50 ms | 95% | one run of 200 deliveries | 5% = 10 deliveries per run |
| SLO-002 | partner-receiver with the Svix server | Proportion of Svix messages stored under 2 s after the send | 95% | one run of 20 messages | 5% = 1 message per run |
| SLO-003 | partner-bff | Proportion of list calls that reply 200 under 100 ms with 1000 events stored | 95% | one run of 100 calls | 5% = 5 calls per run |

## SLI Definitions

| SLI ID | Name | Measurement Method | Data Source | Good Event Definition | Valid Event Definition |
|--------|------|-------------------|-------------|----------------------|----------------------|
| SLI-001 | Receipt latency | Client time from request to 204 | The REQ-506 system test | Time under 50 ms | Each new delivery the test sends straight to the receiver |
| SLI-002 | Delivery delay | Time from the Svix send to the event in `GET /v1/events` | The REQ-506 system test | Time under 2 s | Each Svix message the test sends |
| SLI-003 | BFF list latency | Client time from request to 200 on `GET /v1/webhooks` | The REQ-506 system test | Time under 100 ms | Each list call the test sends |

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
| Fast burn | not applicable | No production traffic. Row 8 adds tracing | none |
| Slow burn | not applicable | No production traffic. Row 8 adds tracing | none |
