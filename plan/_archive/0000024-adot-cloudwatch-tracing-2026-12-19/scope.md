---
title: "Scope - Tracing through ADOT to CloudWatch"
summary: "In, out, and deferred boundaries for the tracing slice."
status: "active"
version: "0.8.0"
---
# Scope - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0

## In Scope

- A new `src/tracing` workspace library with its manifest, docs, and unit tests (ADR-0026).
- The OpenTelemetry SDK start, the settings check, the Fastify plugin, the export allowlist, and the X-Ray header helpers.
- Tracing in `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site`, each under its own `service.name`.
- `trace_id` and `span_id` on each request log line.
- The publish span and its `PutEvents` `TraceHeader` in `core-api`.
- The SQS `AWSTraceHeader` read and the process span in the dispatcher (ADR-0027).
- `TraceHeader` support in the two test fakes, with the AWS copy to `AWSTraceHeader`.
- `event.id`, `event.type`, and `svix.message.id` on the receiver span.
- Two collector configs in `src/tracing/collector/`: `test.yaml` and `cloudwatch.yaml` (ADR-0028).
- A Playwright system test through a real ADOT collector to a test sink, with the targets and the span scan.
- One CI step that runs the collector container.
- A Mac run guide section for the CloudWatch check, with its guide test.
- Updates to the living docs, the component manifests, and `product.yml`.

## Out of Scope

- Metrics and log export to CloudWatch. The north star asks for traces. The story map names it as a gap.
- Trace context through Svix. Svix sends no caller trace header, so the receiver joins by `event.id` (ADR-0027). The story map names it as a gap.
- Browser spans in the site page. The story map names it as a gap.
- Tracing inside the Svix server. The story map names it as a gap.
- Any export to AWS from the cloud session or CI. Only the Mac guide exports to CloudWatch (ADR-0028).
- Sampling rules. The SDK samples every trace, since the proof runs at low volume.
- Trace data in the webhook payload. It would change the partner contract (ADR-0027).
- Changes to `api-events`.

## Deferred

- Nothing deferred.
