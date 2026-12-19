---
title: "ADR 0026: OpenTelemetry JS SDK in a shared tracing package"
summary: "A new tracing workspace package starts the OpenTelemetry trace SDK, makes server spans with a hand-written Fastify plugin, and traces fetch through the undici instrumentation. Each of the six services imports it."
status: "accepted"
component: "tracing"
version: "0.8.0"
---
# ADR-0026 - OpenTelemetry JS SDK in a shared tracing package

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000024-adot-cloudwatch-tracing
**Component:** tracing
**Decided by:** agent
**File:** `docs/adr/0026-opentelemetry-sdk-in-tracing-package.md`
**Date:** 2026-12-19T12:25:13Z

## Context

The north star asks for traces from six services through ADOT. Each service is Fastify 5 on Node 22, run as ESM through `tsx` (ADR-0002). ADR-0009 sets the shared workspace package pattern. npm marks `@opentelemetry/sdk-trace-base`, `@opentelemetry/sdk-trace-node`, and `@opentelemetry/instrumentation-fastify` as deprecated. The TypeScript library list names no tracing library.

## Decision

- A new library `@svix-webhooks-experiment/tracing` 0.8.0 lives at `src/tracing/`. Only this package depends on OpenTelemetry. Each service depends on it.
- It pins these exact versions:
  - `@opentelemetry/api` 1.10.0 and `@opentelemetry/semantic-conventions` 1.45.0.
  - `@opentelemetry/sdk-trace`, `core`, `resources`, and `context-async-hooks` at 3.2.0.
  - `@opentelemetry/exporter-trace-otlp-http` and `instrumentation` at 0.303.0, and `instrumentation-undici` at 0.37.0.
  - `@opentelemetry/propagator-aws-xray` 3.0.0 and `id-generator-aws-xray` 3.0.1 (ADR-0027).
- `startTracing(serviceName, env)` builds the provider by hand. It starts nothing when `OTEL_EXPORTER_OTLP_ENDPOINT` is unset.
- A hand-written Fastify plugin makes the server span from `onRequest` and `onResponse` hooks. It also binds `trace_id` and `span_id` to the request logger.
- The undici instrumentation traces `fetch`. It hooks Node diagnostics channels, so it needs no module patching.
- An export filter keeps allowlisted attributes only. The design list gains `server.address` and `server.port`, so a client span names its host.
- Each export and the shutdown flush give up after 1 s, and `shutdown()` resolves within 2 s. A dead collector then never delays a service stop.
- A second `startTracing` with tracing on throws. A process holds one global tracer provider, and a silent second start would replace it.
- The package exports the event span helpers `startPublishSpan` and `startProcessSpan`, and `recordSvixMessageId` and `recordDeliveryAttributes`. No service then needs to import `@opentelemetry/api`.
- A `./testing` export gives the services' unit tests `SpanKind`, `InMemorySpanExporter`, and `ReadableSpan`. A tracing unit test fails if a service file imports an `@opentelemetry` package.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `@opentelemetry/sdk-node` with auto-instrumentations | One call starts everything | Pulls dozens of packages. Patching ESM needs an `--import` loader hook, which is fragile under `tsx` | Too wide a supply chain, and the hook path breaks silently |
| `@fastify/otel` | The npm successor to the Fastify instrumentation | Patches through the instrumentation loader, so it shares the ESM hook risk. Records attributes outside the allowlist | The plugin needs only two hooks |
| `@opentelemetry/instrumentation-fastify` | Mature | Deprecated on npm | Deprecated |
| `sdk-trace-base` and `sdk-trace-node` | Wide use in examples | Deprecated in favour of `@opentelemetry/sdk-trace` | Deprecated |
| Hand-built provider, own plugin, undici instrumentation | Small, explicit, and no loader hook. One place for the allowlist | The package owns its span naming and must track semantic conventions | Chosen |

## Affected Components

| Component | Impact |
|-----------|--------|
| tracing | New library with the SDK, plugin, filter, and helpers |
| core-api, webhook-dispatcher, partner-portal, partner-receiver, partner-bff, partner-site | Each depends on `tracing`, starts it, and registers the plugin |

## Consequences

**Positive:**
- One package holds every OpenTelemetry pin, so a version bump touches one manifest.
- No loader hook, so `tsx` and plain Node behave the same.
- The allowlist sits in one place for all six services.
- No service manifest lists an OpenTelemetry package, so a service never pins its own copy.

**Negative:**
- The plugin covers Fastify routes only. A new framework needs its own hooks.
- The package tracks span naming conventions by hand.
- The package API grows with each span shape a service needs, such as the receiver's delivery attributes.
- The package drops a batch whose export runs past 1 s.

**Risks:**
- The undici instrumentation may miss a `fetch` call from the `svix` SDK. U2 then wraps the call in a manual client span.

## Related ADRs

- ADR-0002 - depends-on
- ADR-0009 - extends
- ADR-0027 - related-to
- ADR-0028 - related-to
