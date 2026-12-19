---
title: "Story Map - 0000024-adot-cloudwatch-tracing"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000024-adot-cloudwatch-tracing

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Turn tracing on | Set `OTEL_EXPORTER_OTLP_ENDPOINT` and start a service under its own `service.name` | US-001 | REQ-801 |
| Turn tracing on | Start a service with no endpoint, or with `OTEL_SDK_DISABLED=true`, and see it run as today | US-001 | REQ-801 |
| Turn tracing on | Start with a bad endpoint and get exit code 1 that names the variable | US-001 | REQ-801 |
| Turn tracing on | Keep serving requests while the collector is down, with one warning | US-001 | REQ-801 |
| Turn tracing on | Stop a service and see its spans flushed within 2 s | US-001 | REQ-801 |
| Follow an event | See the `core-api` server span for a product create | US-002 | REQ-802 |
| Follow an event | See the publish span, whose X-Ray header rides on the `PutEvents` entry | US-002 | REQ-802 |
| Follow an event | See the dispatcher process span join the trace from `AWSTraceHeader` | US-002 | REQ-802 |
| Follow an event | See the Svix call as a client span under the process span | US-002 | REQ-802 |
| See every service | See server spans from the portal, the BFF, and the site | US-003 | REQ-803 |
| See every service | See the receiver span with `event.id` and `svix.message.id` | US-003 | REQ-803 |
| See every service | See a BFF read and its receiver call in one trace | US-003 | REQ-803 |
| Join logs and traces | Find each request log line by `trace_id` and `span_id` | US-004 | REQ-804 |
| Prove the export | Send spans through a real ADOT collector to a sink and find six service names | US-005 | REQ-805 |
| Prove the export | Meet the read overhead and export delay targets with tracing on | US-005 | REQ-805 |
| Prove the export | Scan every sink span and log line for a credential or payload body | US-005 | REQ-805 |
| Prove the export | Run the collector in the CI system job | US-005 | REQ-805 |
| Check CloudWatch | Run the `awsxray` collector on the Mac and read one trace in CloudWatch | US-006 | REQ-806 |
| Join logs and traces | Export log lines and metrics to CloudWatch | none | gap: out of scope |
| Follow an event | Carry trace context through Svix to the receiver | none | gap: out of scope |
| See every service | See browser spans from the site page | none | gap: out of scope |
| See every service | See spans from inside the Svix server | none | gap: out of scope |

## Gaps

- Export log lines and metrics to CloudWatch: the brief puts both out of scope, since the north star asks for traces. `scope.md` lists it.
- Carry trace context through Svix to the receiver: Svix sends no caller trace header. The receiver joins by `event.id` instead (ADR-0027). `scope.md` lists it.
- See browser spans from the site page: the brief puts browser spans out of scope. `scope.md` lists it.
- See spans from inside the Svix server: the brief puts it out of scope. Svix is a third-party container. `scope.md` lists it.
- The roadmap gains no candidate row. The north star asks for traces from six services, which this row delivers.
