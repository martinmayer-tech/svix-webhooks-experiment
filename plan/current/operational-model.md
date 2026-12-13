# Operational Model - Partner receiver and BFF

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0

> The system is a local proof with no on-call rotation. The human runs it on the Mac. Each partner runs one receiver and one BFF (ADR-0020).

## Component Ownership

| Component | Owner (team/role) | On-call Rotation | Escalation Path |
|-----------|------------------|-----------------|-----------------|
| partner-receiver | the agent | none | the human |
| partner-bff | the agent | none | the human |
| Svix server | the agent, through `src/webhook-dispatcher/deploy/compose.yaml` | none | the human |

## Runbook Triggers

| Trigger | Condition | Action | Automated? |
|---------|-----------|--------|-----------|
| Start stops | Exit code 1 with a variable name | Set the named variable and start again | no |
| Deliveries refused | Svix shows 401 attempts for the endpoint | Check that `RECEIVER_AUTH_TYPE`, its value, and `RECEIVER_SIGNING_SECRET` match the portal endpoint | no |
| Schema refusals | Svix shows 400 attempts for the endpoint | Compare the event with its `api-events` schema. Svix keeps the message | no |
| Upstream errors | BFF replies with code `UPSTREAM_ERROR` | Check the receiver at `GET /health`, then check that both services hold the same `RECEIVER_READ_TOKEN` | no |
| Store empty after restart | The BFF summary shows `total` 0 after a receiver restart | Resend the messages from Svix. The store lives in memory | no |

## Alerting Thresholds

| Alert | Metric | Warning Threshold | Critical Threshold | Channel |
|-------|--------|-------------------|-------------------|---------|
| Refused deliveries | 401 replies on `POST /webhooks` per minute | 1 | 10 | none in this row. Row 8 adds tracing |
| Upstream errors | BFF 502 replies per minute | 1 | 10 | none in this row. Row 8 adds tracing |

## Deployment Model

| Component | Strategy | Rollback Plan | Health Check |
|-----------|----------|--------------|-------------|
| partner-receiver | stop and start one process per partner on port 3300 | Start the previous commit. Svix can resend each message | `GET /health` |
| partner-bff | stop and start one process per partner on port 3400 | Start the previous commit. The BFF holds no state | `GET /health` |

## Backup and Recovery

| Data Store | Backup Frequency | Retention | Recovery Time Objective | Recovery Point Objective |
|-----------|-----------------|-----------|------------------------|------------------------|
| Receiver event store, in memory | none. Test data only | until the receiver stops | 1 minute to restart | all events. Svix resends them on request |
