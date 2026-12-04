---
title: "ADR 0002: Local stack topology and Svix data ownership"
summary: "One root Compose project runs PostgreSQL, Redis, Kafka in KRaft mode, Svix, and Jaeger. Svix owns its own database and Redis keys."
status: "proposed"
component: "local-stack"
version: "0.1.0"
---
# ADR-0002 - Local stack topology and Svix data ownership

**Skill:** [plan](../../ravintio-zero/skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Component:** local-stack
**File:** `docs/adr/0002-local-stack-topology.md`
**Date:** 2026-12-04

## Context

Later steps test against real PostgreSQL, Kafka, Svix, and Jaeger. The chart approves `postgres:16`, `apache/kafka` in KRaft mode, `svix/svix-server`, `redis:7`, and `jaegertracing/all-in-one`. Chart decisions require a health check per service and a random Svix JWT secret in a git-ignored `.env`.

## Decision

- `docker-compose.yml` at the repo root defines five services: `postgres`, `redis`, `kafka`, `svix`, and `jaeger`. The file pins every image tag.
- Each service has a health check, so `docker compose up --wait --wait-timeout 120` enforces the start bound.
- One PostgreSQL instance serves all components. Each owner gets its own database. An init script creates database `svix` for the Svix server. Svix owns that database and its Redis keys, and no project component reads or writes them.
- Kafka runs as one broker and controller in KRaft mode. It advertises `localhost:9092` to the host and `kafka:29092` to the Compose network.
- `src/local-stack/scripts/ensure-env.ts` writes `.env` from `.env.example` with a random `SVIX_JWT_SECRET`, and never overwrites an existing file.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| One PostgreSQL container per owner | Strong isolation | More memory and start time | A database per owner gives enough isolation for a prototype |
| Kafka with ZooKeeper | Familiar | Extra service, deprecated in Kafka 4 | Chart decision picks KRaft |
| Compose file under `src/local-stack/` | Code sits with its component | `docker compose up` from the root would need `-f` | The criterion runs `docker compose up --wait` at the root |

## Affected Components

| Component | Impact |
|-----------|--------|
| local-stack | Owns the Compose file, `.env.example`, and the env script |
| platform-telemetry | Sends traces to the `jaeger` OTLP port 4318 |

## Consequences

**Positive:**
- One command starts every dependency for later steps and CI.
- Svix data stays apart from product data.

**Negative:**
- The Compose file lives at the root, outside its component folder.

**Risks:**
- Docker Hub rate limits can slow a cold start.

## Related ADRs

- 0001 - related-to

## Supersedes

- none

## Superseded By

- none
