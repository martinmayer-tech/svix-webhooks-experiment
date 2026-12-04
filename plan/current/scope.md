---
title: "Scope - Platform skeleton and local stack"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.1.0"
---
# Scope - Platform skeleton and local stack

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Version:** 0.1.0

## In Scope

- npm workspace over `src/*` with root scripts for ESLint, `tsc --noEmit`, and Vitest (REQ-001).
- `product.yml` with id `svix-webhooks-experiment` and the component list (REQ-002).
- Compose stack at the repo root with `postgres`, `redis`, `kafka`, `svix`, and `jaeger`, each with a health check, plus `.env.example` and the `ensure-env` script (REQ-003).
- `platform-telemetry` package with `createLogger` and `startTracing` (REQ-004).
- GitHub Actions workflow with jobs `check` and `stack` (REQ-005).

## Out of Scope

- Application services, REST endpoints, database tables, and Kafka topics. Steps 2 to 6 add them.
- Trace and span ids in log lines. Step 7 adds them.
- Container image builds and publishing. No service exists yet.
- Production deployment and secrets management beyond the local `.env`.

## Deferred

Nothing deferred.
