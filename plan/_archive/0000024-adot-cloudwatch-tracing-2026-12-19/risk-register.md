---
title: "Risk Register - Tracing through ADOT to CloudWatch"
summary: "Risks specific to the tracing slice."
status: "active"
version: "0.8.0"
---
# Risk Register - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | security | A span leaks a token, a secret, a query string, or a payload value | low | high | An export filter keeps only allowlisted attributes. The receiver sets event attributes after its checks pass. REQ-805 AC-3 scans every sink span | open |
| R-002 | security | The agent uses the session's AWS variables to reach CloudWatch | low | high | CLAUDE.md hard limit 6 and ADR-0028 forbid it. No config, script, or CI step reads an AWS key. Only the Mac guide exports | open |
| R-003 | technical | The test fakes carry the trace header where real AWS drops it | low | medium | The Mac check reads one trace across `core-api` and the dispatcher in CloudWatch. `event.id` still joins the spans if the header drops | open |
| R-004 | technical | Tracing pushes the `core-api` read p95 past 100 ms | low | medium | Batch export off the request path. REQ-805 AC-2 runs the NFR-001 read check with tracing on | open |
| R-005 | operational | The collector image pull adds CI time or hits the Docker Hub pull limit | medium | low | One pinned image, pulled once per job. ADR-0028 names ECR Public as the fallback | open |
| R-006 | technical | The OpenTelemetry packages drift apart across release lines | medium | low | Exact pins in `tracing` only. The 3.x SDK packages share one line, and the 0.303.0 packages share another | open |
| R-007 | technical | ESM module patching fails under `tsx`, so a span goes missing | medium | medium | No module patching. The plugin uses Fastify hooks, and the undici instrumentation uses diagnostics channels (ADR-0026) | open |
| R-008 | technical | The Svix SDK `fetch` call runs outside the event's context, so its client span starts a new trace | medium | low | The consumer runs each event's Svix calls inside its process span context. REQ-802 AC-3 checks the parent | open |
| R-009 | operational | A wrong endpoint value stops every service at start | low | medium | The start error names `OTEL_EXPORTER_OTLP_ENDPOINT`. The operational model lists the fix | open |
| R-010 | technical | A collector outage floods the logs with export errors | medium | low | The package logs one warning per run of failures. REQ-801 AC-3 counts the warnings | open |
| R-011 | technical | The export delay check fails on timing alone in CI | medium | low | The services run with a 200 ms batch delay. The spec waits on sink state, never on a fixed sleep | open |
| R-012 | compliance | CloudWatch keeps trace data that holds personal data | low | medium | Spans hold random ids and timings only. The allowlist holds no name or email field | open |

## Assumptions Logged as Risks

| ID | Assumption | Likelihood | Impact if Wrong | Status |
|----|-----------|------------|----------------|--------|
| A-001 | EventBridge copies a `PutEvents` `TraceHeader` to the SQS `AWSTraceHeader` attribute | medium | The dispatcher starts a new trace. `event.id` still joins the spans | open |
| A-002 | The `awsxray` exporter accepts span ids from the X-Ray id generator | medium | CloudWatch drops the spans. The Mac check shows it | open |
| A-003 | Docker Hub serves the collector image to CI | medium | CI pulls from ECR Public instead. ADR-0028 records the change | open |
| A-004 | The `awsxray` exporter turns `event.id` into the searchable annotation `event_id` | medium | The Mac guide reads the id from segment metadata instead | open |
| A-005 | The undici instrumentation traces the `fetch` calls of the `svix` SDK | medium | The Svix call has no client span. U2 wraps the call in a manual client span and records the change | open |
| A-006 | The collector accepts an empty OTLP JSON body with 200, so CI can wait on it | medium | The CI step waits on the receiver port with `curl` instead | open |
