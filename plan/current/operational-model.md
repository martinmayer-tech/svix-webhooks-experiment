# Operational Model - Svix webhook dispatch from EventBridge

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Version:** 0.4.0

> The system is a local proof with no on-call rotation. The human runs it on the Mac.

## Component Ownership

| Component | Owner (team/role) | On-call Rotation | Escalation Path |
|-----------|------------------|-----------------|-----------------|
| webhook-dispatcher | the agent | none | the human |
| Svix server | the agent, through `deploy/compose.yaml` | none | the human |

## Runbook Triggers

| Trigger | Condition | Action | Automated? |
|---------|-----------|--------|-----------|
| Start stops | Exit code 1 with a variable name | Set the named variable and start again | no |
| Svix unreachable at start | Exit code 1 after 5 registry tries | Start Svix with `docker compose up`, then the dispatcher | no |
| Send failures | The batch log shows `failed` above 0 | Check Svix health. SQS returns the messages after the visibility timeout | yes |
| Dead-letter queue holds messages | `ApproximateNumberOfMessages` above 0 on the dead-letter queue | Read one message, fix the cause, and move them back with `start-message-move-task` | no |

## Alerting Thresholds

| Alert | Metric | Warning Threshold | Critical Threshold | Channel |
|-------|--------|-------------------|-------------------|---------|
| Dead letters | Dead-letter queue depth | 1 | 10 | none in this row. Row 7 adds CloudWatch |
| Queue backlog | Dispatch queue `ApproximateAgeOfOldestMessage` | 60 s | 300 s | none in this row. Row 7 adds CloudWatch |

## Deployment Model

| Component | Strategy | Rollback Plan | Health Check |
|-----------|----------|--------------|-------------|
| webhook-dispatcher | stop and start one process | Start the previous commit. SQS keeps unsent events | `GET /health` |
| Svix server | `docker compose up` | `docker compose down`, then up with the previous tag | `GET /api/v1/health/` |

## Backup and Recovery

| Data Store | Backup Frequency | Retention | Recovery Time Objective | Recovery Point Objective |
|-----------|-----------------|-----------|------------------------|------------------------|
| Svix PostgreSQL | none. Test data only | until `docker compose down -v` | 5 minutes to recreate | all data. The dispatcher registers the types again at start |
| Dispatch queue | none. SQS keeps messages for 4 days by default | 4 days | not applicable | none lost while SQS holds them |
