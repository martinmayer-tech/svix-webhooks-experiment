---
title: "Requirement: REQ-004 - Telemetry bootstrap"
summary: "A shared package that creates a pino logger and starts OpenTelemetry tracing."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-004 - Telemetry bootstrap

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Source:** US-004
**Priority:** must-have

## User Story

As a component author, I import one package for JSON logging and tracing, so that every service logs and traces the same way.

## Functional Requirements
- The package `@svix-webhooks-experiment/platform-telemetry` exports `createLogger(options)`. It returns a pino logger that writes JSON with base fields `service` and `version`. The level comes from `options.level`, then `LOG_LEVEL`, then `info`.
- The package exports `startTracing(options)`. It starts an OpenTelemetry Node SDK with the service name, the Node auto-instrumentations, and an OTLP HTTP trace exporter. The endpoint comes from `options.endpoint`, then `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, then `http://localhost:4318/v1/traces`.
- `startTracing` returns a handle whose `shutdown()` flushes and stops the SDK.
- `startTracing` does nothing and returns a no-op handle when `OTEL_SDK_DISABLED` is `true`.

## Acceptance Criteria
- [ ] AC-1: JSON log line
  - Given a logger from `createLogger({ service: "demo", version: "1.2.3" })` that writes to a test stream
  - When the caller logs `info` with a message
  - Then the stream receives one JSON line with `service` `demo`, `version` `1.2.3`, the message, and level 30
- [ ] AC-2: Tracing endpoint
  - Given no `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`
  - When the caller resolves the tracing options for service `demo`
  - Then the endpoint is `http://localhost:4318/v1/traces` and the service name is `demo`
  - And an explicit option or the variable overrides the default
- [ ] AC-3: Start and shut down
  - Given tracing started for service `demo`
  - When the caller ends a span and calls `shutdown()`
  - Then the promise resolves with no error, even when no collector listens

## Dependencies
- REQ-001 for the test runner.
