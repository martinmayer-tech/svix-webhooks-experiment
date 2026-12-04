# Architecture Overview

> Living document. Reflects current system state. Updated after every pipeline run.
> Do not archive this file. Update it in place.

Last updated: 0000002-platform-skeleton

## System Summary

Svix Webhooks Experiment is a prototype product API. Product changes flow out as Kafka events and as Svix webhooks. The repo holds the platform skeleton: an npm TypeScript workspace, a shared telemetry package, and a local Docker Compose stack. No application service exists yet.

## Components

| Component | Type | Purpose | Status |
|-----------|------|---------|--------|
| platform-telemetry | library | Shared pino logger and OpenTelemetry tracing bootstrap | active |
| local-stack | library | Compose stack, `.env` setup, and database init for local work and CI | active |

## Communication Patterns

```mermaid
flowchart LR
    S[service using platform-telemetry] -->|OTLP HTTP 4318| J[jaeger]
    X[svix] -->|SQL| P[postgres]
    X -->|queue and cache| R[redis]
```

## Data Ownership

| Data Store | Owner | Consumers |
|------------|-------|-----------|
| PostgreSQL database `svix` | Svix server (third party, run by local-stack) | none |
| Redis keys | Svix server (third party, run by local-stack) | none |

## External Dependencies

| Dependency | Type | Components That Use It |
|-----------|------|----------------------|
| `pino` | npm | platform-telemetry |
| OpenTelemetry Node SDK and OTLP HTTP exporter | npm | platform-telemetry |
| PostgreSQL 16, Redis 7, Kafka 4.3.2, Svix server 1.105.0, Jaeger 1.76.0 | container | local-stack |

## Key Architectural Decisions

- ADR-0001: one npm workspace over `src/*` in TypeScript on Node 22, so every component shares one toolchain.
- ADR-0002: one root Compose stack with a health check per service. Svix owns its own database and Redis keys.
- ADR-0003: one shared telemetry package, so every service logs and traces the same way.
