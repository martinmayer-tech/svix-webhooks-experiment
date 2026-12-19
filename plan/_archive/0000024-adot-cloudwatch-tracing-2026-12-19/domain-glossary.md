---
title: "Domain Glossary - Tracing through ADOT to CloudWatch"
summary: "Terms used by the tracing slice."
status: "active"
version: "0.8.0"
---
# Domain Glossary - Tracing through ADOT to CloudWatch

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Version:** 0.8.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Span | One timed unit of work with a name, a kind, a parent, and attributes | none | tracing, all six services |
| Trace | The tree of spans that share one trace id | none | tracing, all six services |
| Server span | The span `tracingPlugin` makes for one Fastify request, named `{method} {route template}` | request span | tracing, all six services |
| Client span | The span the undici instrumentation makes for one outgoing `fetch` call | none | tracing, webhook-dispatcher, partner-portal, partner-bff |
| Publish span | The producer span `core-api` starts for one outbox event, named `publish {event type}` | producer span | core-api |
| Process span | The consumer span the dispatcher starts for one SQS message, named `process {event type}` | consumer span | webhook-dispatcher |
| Trace id | The 32 hex digits that name a trace. Request log lines carry it as `trace_id` | none | tracing, all six services |
| X-Ray trace id | The trace id written as `1-{8 hex}-{24 hex}`. The first 8 hex digits are the start time in epoch seconds | none | tracing, docs |
| X-Ray trace header | The text `Root={X-Ray trace id};Parent={span id};Sampled=1` that carries trace context through AWS | X-Ray header | tracing, core-api, webhook-dispatcher |
| TraceHeader | The `PutEvents` entry field that holds the X-Ray trace header | none | core-api |
| AWSTraceHeader | The SQS system attribute where AWS copies the `TraceHeader` | none | webhook-dispatcher |
| traceparent | The W3C HTTP header that carries trace context between services | W3C trace context | tracing, all six services |
| OTLP endpoint | The base URL in `OTEL_EXPORTER_OTLP_ENDPOINT`. Spans go to `{endpoint}/v1/traces` over OTLP/HTTP | none | tracing |
| Collector | The ADOT Collector v0.51.0 container that takes OTLP spans and exports them | ADOT collector | tracing, docs |
| Sink | The test HTTP server that takes the collector's OTLP JSON export and lists the spans | trace sink | tracing tests |
| Export filter | The step before export that keeps only allowlisted span attributes | allowlist | tracing |
| Export delay | Time from the end of a request's reply to the sink arrival of its server span | none | tracing tests |
| Tracing handle | The object `startTracing` returns, with a `shutdown()` that flushes the open batch | handle | tracing |
