---
title: "ADR 0003: Shared telemetry bootstrap package"
summary: "Services log with pino and trace with the OpenTelemetry Node SDK through one shared workspace package."
status: "proposed"
component: "platform-telemetry"
version: "0.1.0"
---
# ADR-0003 - Shared telemetry bootstrap package

**Skill:** [plan](../../ravintio-zero/skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Component:** platform-telemetry
**File:** `docs/adr/0003-shared-telemetry-package.md`
**Date:** 2026-12-04

## Context

Steps 2 to 7 add services that must log and trace the same way, so that step 7 can join one trace across three services. The chart approves `pino` and the OpenTelemetry packages `api`, `sdk-node`, `auto-instrumentations-node`, and `exporter-trace-otlp-http`.

## Decision

The workspace package `@svix-webhooks-experiment/platform-telemetry` exports `createLogger` and `startTracing`. `createLogger` returns a pino logger with base fields `service` and `version`. `startTracing` starts the Node SDK with the auto-instrumentations and an OTLP HTTP exporter. The endpoint defaults to `http://localhost:4318/v1/traces`, and `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` overrides it. `OTEL_SDK_DISABLED=true` turns tracing off.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Each service sets up its own telemetry | No shared package | Drift between services | Step 7 needs the same setup everywhere |
| OTLP over gRPC | Smaller payloads | Not on the approved list | The chart approves the HTTP exporter |

## Affected Components

| Component | Impact |
|-----------|--------|
| platform-telemetry | New package |

## Consequences

**Positive:**
- Every service gets the same log shape and trace export with two calls.

**Negative:**
- The auto-instrumentations add install size to every service.

**Risks:**
- A change to the package touches every service at once.

## Related ADRs

- 0001 - depends-on
- 0002 - related-to

## Supersedes

- none

## Superseded By

- none
