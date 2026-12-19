---
title: "Requirement: REQ-805 - System trace flow"
summary: "A Playwright system test sends spans from six services through a real ADOT collector to a sink, checks the event trace, the targets, and the span scan, and runs in CI."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-805 - System trace flow

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-005
**Priority:** must-have

## User Story

As an operator, I rely on a system test through a real ADOT collector, so that the export path is proven in CI.

## Functional Requirements

- The test lives at `src/tracing/tests/system/req-805-system-trace-flow.spec.ts`. `src/tracing/playwright.config.ts` runs it with one worker and no retries. `src/tracing/package.json` gains a `test:system` script.
- `src/tracing/collector/test.yaml` holds the `otlp` receiver on `127.0.0.1:4318`, the `batch` processor, and an `otlp_http` exporter. The exporter sends JSON with no compression to `${env:TRACE_SINK_URL}`.
- `src/tracing/tests/system/trace-sink.ts` is the test sink. It listens on `127.0.0.1:4319`, takes `POST /v1/traces` as OTLP JSON, and records each span with its arrival time. `GET /_spans` lists them, `DELETE /_spans` clears them, and `GET /_health` answers 200.
- The config needs `TRACE_COLLECTOR_URL` and the Svix variables that the dispatcher tests need. A missing variable stops the run with an error that names it.
- The spec starts the sink, the dispatcher fake AWS server, and all six services with `OTEL_EXPORTER_OTLP_ENDPOINT` set to `TRACE_COLLECTOR_URL` and `OTEL_BSP_SCHEDULE_DELAY` `200`. Each child environment drops every `AWS_`, `OTEL_`, and `TRACE_` runner variable and `SVIX_JWT_SECRET`, then takes the dummy AWS pair `test`/`test`. The services use ports 3700 to 3705 and the fake uses 4030, apart from the other workspaces. The spec stops each process by its own pid.
- If no collector answers at `TRACE_COLLECTOR_URL`, the spec starts `amazon/aws-otel-collector:v0.51.0` as container `ravintio-req805-collector`. It runs on the host network with `test.yaml` mounted read-only, and the spec removes it by name at the end. The spec reuses a collector that already answers, as in CI, and leaves it running.
- The spec registers one partner and a Bearer endpoint through the portal. It points the endpoint at the receiver and reads the signing secret, as the REQ-506 receiver spec does.
- The spec drives a product create, waits for the Svix delivery at the receiver, reads `GET /v1/webhooks` through the BFF, and loads the site page.
- The spec waits on sink state, never on a fixed sleep.
- The export delay of one create runs from the end of its `core-api` reply to the sink arrival of its server span. The spec sends a fresh `traceparent` with each create to find that span.
- The scan covers every attribute key and value of every sink span. The secret list holds the `core-api` key, the Svix token, the signing secret, the read token, the partner token, and the product name.
- `.github/workflows/ci.yml` gains a step before `System API tests`. It runs `amazon/aws-otel-collector:v0.51.0` on the host network with `test.yaml` and `TRACE_SINK_URL=http://127.0.0.1:4319`. It waits up to 60 s for the receiver port. The job sets `TRACE_COLLECTOR_URL=http://127.0.0.1:4318`.
- The other workspaces' system tests run with no OTLP endpoint, as today.

## Acceptance Criteria

- [ ] AC-1: One event trace and six services
  - Given the collector, the sink, the fake AWS server, Svix, and the six services running with tracing on
  - When the spec creates a product and the receiver stores its delivery
  - Then one sink trace holds the `core-api` server span `POST /api/v1/products` and the `publish product.created` span
  - And the same trace holds the dispatcher `process product.created` span and its client span to Svix
  - And the receiver span carries the product event's `event.id` and a `svix.message.id`
  - And the BFF read shares a trace with its receiver call, and the sink holds all six service names
- [ ] AC-2: The targets hold with tracing on
  - Given the same services
  - When the spec sends 200 sequential `GET /api/v1/products/{id}` calls and 20 product creates
  - Then the read p95 is under 100 ms, and the export delay p95 is under 5 s
- [ ] AC-3: Span scan, and no silent pass
  - Given the sink after AC-1 and AC-2
  - When the spec scans every span attribute key and value
  - Then no span holds a value from the secret list or an attribute outside the REQ-801 allowlist
  - But a run with `TRACE_COLLECTOR_URL` unset stops before any test with an error that names it, and exits non-zero

## Dependencies

- REQ-801 to REQ-804.
- ADR-0028 for the collector image and configs. ADR-0019 for the CI host network. ADR-0015 for the Svix server.
