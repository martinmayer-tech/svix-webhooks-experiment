# Operational Model - Partner portal for endpoint registration

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Version:** 0.5.0

> The system is a local proof with no on-call rotation. The human runs it on the Mac.

## Component Ownership

| Component | Owner (team/role) | On-call Rotation | Escalation Path |
|-----------|------------------|-----------------|-----------------|
| partner-portal | the agent | none | the human |
| Svix server | the agent, through `deploy/compose.yaml` | none | the human |

## Runbook Triggers

| Trigger | Condition | Action | Automated? |
|---------|-----------|--------|-----------|
| Start stops | Exit code 1 with a variable name | Set the named variable and start again | no |
| Upstream errors | Replies with code `UPSTREAM_ERROR` | Check Svix health, then retry the call | no |
| Lost partner token | The partner reports it | The operator reissues the token | no |

## Alerting Thresholds

| Alert | Metric | Warning Threshold | Critical Threshold | Channel |
|-------|--------|-------------------|-------------------|---------|
| Upstream errors | 502 replies per minute | 1 | 10 | none in this row. Row 7 adds CloudWatch |

## Deployment Model

| Component | Strategy | Rollback Plan | Health Check |
|-----------|----------|--------------|-------------|
| partner-portal | stop and start one process | Start the previous commit. Svix keeps every partner | `GET /health` |

## Backup and Recovery

| Data Store | Backup Frequency | Retention | Recovery Time Objective | Recovery Point Objective |
|-----------|-----------------|-----------|------------------------|------------------------|
| Svix PostgreSQL | none. Test data only | until `docker compose down -v` | 5 minutes to recreate | all data. The operator onboards partners again |
