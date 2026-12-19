---
title: "Requirement: REQ-801 - Tracing package"
summary: "A shared tracing package starts the OpenTelemetry SDK from one OTLP endpoint, makes one server span per request, and leaves each service as today when the endpoint is unset."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-801 - Tracing package

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I set one OTLP endpoint, so that each service sends spans under its own name.

## Functional Requirements

- The workspace package `@svix-webhooks-experiment/tracing` 0.8.0 lives at `src/tracing/`. It exports `startTracing`, `tracingPlugin`, `toXrayHeader`, `fromXrayHeader`, and the `Tracing` handle type.
- `startTracing(serviceName, env)` reads `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SDK_DISABLED`, and `OTEL_BSP_SCHEDULE_DELAY` from `env`.
- An unset or empty endpoint, or `OTEL_SDK_DISABLED=true`, turns tracing off. The handle then registers no provider and sends nothing.
- The endpoint must be an absolute `http` or `https` URL with no credentials, query, or fragment. `OTEL_SDK_DISABLED` takes `true` or `false`. `OTEL_BSP_SCHEDULE_DELAY` takes a whole number of milliseconds from 1 to 60000.
- A bad value throws an error that names the variable and never echoes a credential. Each service start prints that error and exits with code 1.
- With tracing on, the package registers a tracer provider from `@opentelemetry/sdk-trace` with these parts:
  - a resource whose `service.name` is `serviceName`
  - the AWS X-Ray id generator
  - a batch span processor with a 500 ms default delay and at most 512 spans a batch
  - the OTLP/HTTP exporter to `{endpoint}/v1/traces`
  - the async hooks context manager
  - a composite propagator of W3C trace context and the AWS X-Ray header
  - the undici instrumentation, so each `fetch` call makes a client span and sends `traceparent`
- `tracingPlugin` makes one server span per Fastify request. Its name is `{method} {route template}`, or `{method}` alone for an unmatched route. It continues an incoming `traceparent`. A 5xx reply sets the span status to error.
- An export filter keeps only allowlisted span attributes. The allowlist holds `service.name`, `http.request.method`, `http.route`, `http.response.status_code`, `server.address`, `server.port`, `event.type`, `event.id`, and `svix.message.id`. No header, query string, body, token, or secret reaches a span.
- `toXrayHeader(context)` writes `Root=1-{8 hex}-{24 hex};Parent={16 hex};Sampled=1`. `Sampled` follows the span's sampled flag, so an unsampled span writes `Sampled=0`. `fromXrayHeader(text)` returns a span context, or `undefined` for a missing or malformed header.
- When an export fails, the package logs one warning that names the endpoint origin. Further failures in a row log nothing. A request never waits on or fails from an export.
- Each export, with its retries, gives up after 1 s. The OTLP/HTTP exporter sends OTLP JSON.
- `handle.shutdown()` flushes the open batch and resolves within 2 s, even when the collector is down.
- A second `startTracing` with tracing on in the same process throws, until `shutdown()` of the first handle resolves.

## Acceptance Criteria

- [ ] AC-1: Off by default, and bad values name the variable
  - Given no `OTEL_EXPORTER_OTLP_ENDPOINT`, and in a second case an endpoint with `OTEL_SDK_DISABLED=true`
  - When `startTracing('core-api', env)` runs and a Fastify app with `tracingPlugin` serves `GET /health`
  - Then the reply matches today's reply, and no request reaches the OTLP endpoint
  - And each bad value throws an error that names its variable: endpoint `ftp://x`, `http://u:p@x`, `http://x?a=1`, and `not a url`, `OTEL_SDK_DISABLED` `maybe`, and `OTEL_BSP_SCHEDULE_DELAY` `abc`
- [ ] AC-2: Server span with the allowlist
  - Given tracing on with the endpoint set to an in-test OTLP/HTTP sink and `OTEL_BSP_SCHEDULE_DELAY` `50`
  - When the app serves `GET /items/42?token=t-secret` with a `traceparent` header and an `authorization` header
  - Then the sink gets one server span `GET /items/:id` with `service.name` `core-api`, `http.route` `/items/:id`, and status code 200
  - And its trace id equals the `traceparent` trace id, and no attribute key or value holds `t-secret` or the `authorization` value
- [ ] AC-3: Collector down
  - Given tracing on with the endpoint set to a closed port
  - When the app serves 3 requests and `handle.shutdown()` runs
  - Then each request returns 200, the package logs exactly one export warning, and `shutdown()` resolves within 2 s

## Dependencies

- ADR-0026 for the SDK parts and the hand-written plugin.
- ADR-0027 for the propagators and the X-Ray id generator.
