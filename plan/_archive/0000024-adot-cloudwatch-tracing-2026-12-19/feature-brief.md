---
title: "Feature Brief - Tracing through ADOT to CloudWatch"
summary: "Six services send OpenTelemetry traces through an ADOT collector, which exports to Amazon CloudWatch."
status: "approved"
version: "0.8.0"
---
# Feature Brief - Tracing through ADOT to CloudWatch

**Feature ID:** 0000024-adot-cloudwatch-tracing

> The agent drafted this brief from roadmap row 9, `plan/north-star.md`, and backlog entry 0000015.

## Business Goal

The north star asks for one observability system that works with OpenTelemetry. The shape is an ADOT collector that exports to Amazon CloudWatch, with traces from six services. No service emits a trace today. This row lets an operator follow one API change from `core-api` to the partner receiver.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Tracing package | As an operator, I set one OTLP endpoint, so that each service sends spans under its own name | must-have | 1 |
| Event trace | As an operator, I follow one trace from a `core-api` request through EventBridge and SQS to the dispatcher's Svix call, so that I see where an event spent its time | must-have | 1 |
| Partner services | As an operator, I see spans from the portal, the receiver, the BFF, and the site, so that every service shows in CloudWatch | must-have | 1 |
| Log correlation | As an operator, I find a request's log lines by its trace id, so that logs and traces join up | must-have | 1 |
| Collector test | As an operator, I rely on a system test through a real ADOT collector, so that the export path is proven in CI | must-have | 1 |
| Mac check | As an operator, I run the CloudWatch check from the Mac guide, so that the AWS export gets checked | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All six | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `tracing` | library | new | Starts the OpenTelemetry SDK, the propagators, the exporter, and the Fastify plugin. Holds the collector configs |
| `core-api` | microservice | existing | Server spans, and a publish span whose X-Ray header rides on each `PutEvents` entry |
| `webhook-dispatcher` | microservice | existing | Reads `AWSTraceHeader` from SQS and continues the trace into its Svix call |
| `partner-portal`, `partner-receiver`, `partner-bff`, `partner-site` | microservice | existing | Server spans and traced `fetch` calls |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| None new | - | Spans leave each process for the collector. CloudWatch keeps them |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Each service | ADOT collector | OTLP/HTTP | `POST {OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces` |
| `core-api` | EventBridge | `PutEvents` | `TraceHeader` on each entry, in X-Ray format |
| SQS | `webhook-dispatcher` | `ReceiveMessage` | The `AWSTraceHeader` system attribute |
| ADOT collector | CloudWatch | `awsxray` exporter | X-Ray segments, shown in CloudWatch traces |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Tracing | OpenTelemetry JS with the X-Ray propagator and id generator. ADOT Collector v0.51.0 |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright test runner |
| IaC | none |
| Cloud | Amazon CloudWatch through ADOT, checked on the Mac only |
| Compute | local Node processes and one collector container |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- The `tracing` package, its collector configs, and its docs.
- Tracing in all six services, with trace ids in their request logs.
- Trace context through `PutEvents` and SQS, and the fakes that carry it.
- A system test through a real ADOT collector, the CI change, and the Mac guide section.

### Out of Scope
- Metrics and log export to CloudWatch. The north star asks for traces.
- Trace context through Svix. Svix sends no caller trace header, so the receiver joins by `event.id`.
- Browser spans in the partner site page.
- Tracing inside the Svix server.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Overhead | With tracing on, p95 of 200 `GET /api/v1/products/{id}` calls stays under 100 ms | The system test with a real collector |
| Export delay | Spans reach the sink at p95 under 5 s after the request ends | 20 product creates in the system test |
| Safety | No span or log holds a credential, token, or payload body | A scan of every sink span in the system test |

## Constraints and Assumptions

### Constraints
- The agent never uses the session's AWS variables. Only the Mac guide exports to CloudWatch.
- No database besides Svix's.
- Each service runs as today when the operator sets no OTLP endpoint.

### Assumptions
- EventBridge copies a `PutEvents` `TraceHeader` to the SQS `AWSTraceHeader` attribute. Impact if wrong: the dispatcher starts a new trace, and `event.id` still joins them.
- The `awsxray` exporter accepts spans whose ids come from the X-Ray id generator. Impact if wrong: CloudWatch drops the spans, and the Mac check shows it.

## Scenario Paths

**Happy path:** An operator sets the OTLP endpoint and starts the collector and the services. A product create yields one trace with `core-api` and dispatcher spans. The receiver span for that delivery carries the same `event.id`.

**First-run path:** The operator sets no OTLP endpoint. Each service starts as today and sends no span.

**Error / sad path:** The collector is down. Requests still succeed. The exporter drops spans and logs one warning.

**Cross-session continuity:** Services keep no trace state. A restart starts fresh. CloudWatch keeps the traces it received.

## Acceptance Criteria

- [ ] AC-1: With `OTEL_EXPORTER_OTLP_ENDPOINT` set, each of the six services sends spans with its own `service.name`. Without it, each starts as today.
- [ ] AC-2: A product create yields one trace that holds the `core-api` server span, its publish span, and the dispatcher's process span and Svix call.
- [ ] AC-3: The receiver span for that delivery carries the event id and the Svix message id. A BFF read and its receiver call share one trace.
- [ ] AC-4: Each request log line carries `trace_id` and `span_id`.
- [ ] AC-5: A system test sends spans through a real ADOT collector to a sink and finds all six service names.
- [ ] AC-6: The NFR targets hold, and no span holds a credential or payload body.
- [ ] AC-7: `docs/mac-run-guide.md` lists the CloudWatch check, with the `awsxray` exporter config.

## Environment

- The session runs a Docker daemon that the agent starts. Svix server v1.105.0, PostgreSQL 16, and the ADOT collector run as containers on the host network.
- ECR Public refused the collector image with a data limit. Docker Hub `amazon/aws-otel-collector` served it.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog pickup

- 0000015: pulled in. Trace ids in logs join this row. Its Kafka and Jaeger parts are moot.
- 0000017: leave for row 10. 0000011: leave, since a typed `core-api` client is outside the roadmap.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, 0000040, 0000042, and 0000043: leave for the test rounds (ADR-0016).
- 0000030 and 0000038: leave. Both need a pack change.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points.
