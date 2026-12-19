# Operational Model - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0

> The system is a local proof with no on-call rotation. The human runs it on the Mac. This row changes six services and adds one collector container beside them.

## Component Ownership

| Component | Owner (team/role) | On-call Rotation | Escalation Path |
|-----------|------------------|-----------------|-----------------|
| tracing | the agent | none | the human |
| ADOT collector | the agent, configs in `src/tracing/collector/` | none | the human |
| core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site | the agent | none | the human |

## Runbook Triggers

| Trigger | Condition | Action | Automated? |
|---------|-----------|--------|-----------|
| Start stops | Exit code 1 with the name `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SDK_DISABLED`, or `OTEL_BSP_SCHEDULE_DELAY` | Set the named variable to a valid value, or unset the endpoint to run without tracing | no |
| Export warning | One log warning that names the endpoint origin | Check the collector container runs and listens on `127.0.0.1:4318`. Requests keep working meanwhile | no |
| No traces in CloudWatch | The `aws xray get-trace-summaries` command lists no trace | Read the collector logs for an `awsxray` error. Check the profile holds `xray:PutTraceSegments` and the region matches | no |
| Two traces for one event | The dispatcher span has a new trace id | Search CloudWatch by the `event_id` annotation. Check that the queue sees `AWSTraceHeader` | no |
| Collector pull fails in CI | The CI step fails on a pull limit | Rerun the job, or switch the image to ECR Public and record it in ADR-0028 | no |

## Alerting Thresholds

| Alert | Metric | Warning Threshold | Critical Threshold | Channel |
|-------|--------|-------------------|-------------------|---------|
| Server errors | Server spans with status error per minute, per service | 1 | 10 | CloudWatch traces on the Mac. No alarm in this row |
| Export failures | Export warnings per service start | 1 | not applicable | The service log |

## Deployment Model

| Component | Strategy | Rollback Plan | Health Check |
|-----------|----------|--------------|-------------|
| tracing | a workspace library, shipped inside each service | Revert the commit. Unset the endpoint to turn tracing off with no code change | The service `GET /health` |
| ADOT collector | `docker run` of `amazon/aws-otel-collector:v0.51.0` on loopback | Stop the container. The services keep serving | The OTLP port `127.0.0.1:4318` accepts a connection |
| Six services | stop and start each process, as today | Start the previous commit. No service keeps trace state | `GET /health` on each |

## Backup and Recovery

| Data Store | Backup Frequency | Retention | Recovery Time Objective | Recovery Point Objective |
|-----------|-----------------|-----------|------------------------|------------------------|
| Spans in a service batch | none | until export, at most 500 ms by default | 1 minute to restart | A crash loses at most one open batch |
| Traces in X-Ray | none, AWS keeps them | 30 days | not applicable | not applicable |
