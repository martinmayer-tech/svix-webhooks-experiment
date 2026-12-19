---
title: "Discovery - 0000024-adot-cloudwatch-tracing"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000024-adot-cloudwatch-tracing

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Seven components in `src/` beside eight archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` at `cb41776`, one post-squash commit past `origin/main` at `8b8c574` after PR 10 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.7.0`, policy `max-component-version`. Component versions: `api-events` 0.1.0, `core-api` 0.3.0, `webhook-dispatcher` 0.4.0, `partner-portal` 0.5.0, `partner-receiver` 0.6.0, `partner-bff` 0.6.0, `partner-site` 0.7.0.
- The north star asks for one observability system that works with OpenTelemetry: an ADOT collector exporting to Amazon CloudWatch, with traces from six services. It rules out a local back end such as OpenObserve.
- The six services: `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site`. `api-events` is a library.
- Constraining ADRs:
  - ADR-0001: tracing waits for row 8 because ADOT and CloudWatch need AWS access that the cloud session lacks.
  - ADR-0002: TypeScript, Fastify 5, and npm workspaces. ADR-0009 sets the shared workspace package pattern.
  - ADR-0011 and ADR-0013: `core-api` sends `PutEvents` and the dispatcher reads SQS. Test fakes speak both protocols. The Mac guide checks real AWS.
  - ADR-0019: Svix runs on the CI host network.
- Event flow and trace points:
  - `core-api` request, then the outbox `PutEvents` entry (`src/core-api/src/events/outbox.ts:86`). The entry has no `TraceHeader` today.
  - EventBridge rule to an SQS queue. AWS copies a `PutEvents` `TraceHeader` to the SQS `AWSTraceHeader` system attribute.
  - The dispatcher `ReceiveMessage` call (`src/webhook-dispatcher/src/sqs-api.ts:21`) asks for no system attribute today.
  - The dispatcher sends to Svix through the `svix` SDK, which uses `fetch`.
  - Svix delivers to the receiver with its own headers. Svix carries no caller trace header.
  - `partner-bff` reads `partner-receiver` with `fetch` (`src/partner-bff/src/receiver-client.ts:43`).
- No service has tracing. Each uses the Fastify logger, which is `pino`.
- Tests: 493 Vitest unit tests and 66 Playwright system tests. All passed in a clean clone at P0 of this run.

## Environment probes

- `public.ecr.aws/aws-observability/aws-otel-collector` refused the pull with `Data limit exceeded`.
- `amazon/aws-otel-collector:latest` on Docker Hub pulled. It reports ADOT Collector v0.51.0, label `release-v0.51.x`.
- A probe config loaded with no unknown-component error. It named the `otlp` receiver, the `batch` processor, and four exporters: `otlphttp`, `debug`, `awsxray`, and `file`.
- One OTLP/HTTP span sent to the collector reached a local sink through `otlphttp`. The sink got gzip bodies by default.
- npm registry versions on 2026-12-19:
  - `@opentelemetry/api` 1.10.0
  - `@opentelemetry/sdk-trace` 3.2.0
  - `@opentelemetry/core` 3.2.0
  - `@opentelemetry/resources` 3.2.0
  - `@opentelemetry/context-async-hooks` 3.2.0
  - `@opentelemetry/exporter-trace-otlp-http` 0.303.0
  - `@opentelemetry/instrumentation` 0.303.0
  - `@opentelemetry/instrumentation-undici` 0.37.0
  - `@opentelemetry/propagator-aws-xray` 3.0.0
  - `@opentelemetry/id-generator-aws-xray` 3.0.1
  - `@opentelemetry/semantic-conventions` 1.45.0
- npm marks `@opentelemetry/sdk-trace-base` and `@opentelemetry/sdk-trace-node` as deprecated, with `@opentelemetry/sdk-trace` in their place. It marks `@opentelemetry/instrumentation-fastify` as deprecated, with `@fastify/otel` in its place.
- The TypeScript library list names `pino` for logging and no tracing library.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000015 (tracing and logging) serves this row. Its Kafka and Jaeger parts are moot under the north star.
- 0000017 serves row 10. 0000011 sits outside the roadmap.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, 0000040, 0000042, and 0000043 serve the test rounds (ADR-0016).
- 0000030 and 0000038 need a pack change.
