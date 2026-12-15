# Operational Model - Partner site

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000041-partner-site
**Version:** 0.7.0

> The system is a local proof with no on-call rotation. The human runs it on the Mac. Each partner runs one site beside its receiver and BFF (ADR-0020).

## Component Ownership

| Component | Owner (team/role) | On-call Rotation | Escalation Path |
|-----------|------------------|-----------------|-----------------|
| partner-site | the agent | none | the human |

## Runbook Triggers

| Trigger | Condition | Action | Automated? |
|---------|-----------|--------|-----------|
| Start stops | Exit code 1 with the name `SITE_BFF_URL`, `PORT`, or `HOST` | Set the named variable to a valid value and start again | no |
| Page shows the error state | `The webhook service is not reachable.` on every load | Check the BFF at `GET /health`. Then check that `BFF_ALLOWED_ORIGIN` equals the site origin | no |
| Page calls blocked | The browser console names `connect-src` or CORS | Check that `SITE_BFF_URL` holds the BFF origin the BFF serves on | no |
| Empty list after restart | The summary shows a total of 0 after a receiver restart | Resend the messages from Svix. The receiver store lives in memory | no |

## Alerting Thresholds

| Alert | Metric | Warning Threshold | Critical Threshold | Channel |
|-------|--------|-------------------|-------------------|---------|
| Site errors | 5xx replies from the site per minute | 1 | 10 | none in this row. Row 8 adds tracing |

## Deployment Model

| Component | Strategy | Rollback Plan | Health Check |
|-----------|----------|--------------|-------------|
| partner-site | stop and start one process per partner on port 3500 | Start the previous commit. The site holds no state | `GET /health` |

## Backup and Recovery

| Data Store | Backup Frequency | Retention | Recovery Time Objective | Recovery Point Objective |
|-----------|-----------------|-----------|------------------------|------------------------|
| None. The site and the page keep no data | none | none | 1 minute to restart | not applicable. The receiver holds the events |
