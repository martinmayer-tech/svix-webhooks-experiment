---
title: "Requirement: REQ-003 - Local stack"
summary: "A Docker Compose stack with PostgreSQL, Kafka, Svix with Redis, and Jaeger, each with a health check."
status: "active"
version: "0.1.0"
---
# Requirement: REQ-003 - Local stack

**Skill:** [plan](../skills/ravintio-plan/SKILL.md)
**Feature:** 0000002-platform-skeleton
**Source:** US-003
**Priority:** must-have

## User Story

As a developer, I start PostgreSQL, Kafka, Svix with Redis, and Jaeger with one command, so that later steps test against real services.

## Functional Requirements
- `docker-compose.yml` at the repo root defines `postgres` (`postgres:16`), `redis` (`redis:7`), `kafka` (`apache/kafka`, single-node KRaft), `svix` (`svix/svix-server`), and `jaeger` (`jaegertracing/all-in-one`). The file pins every image tag.
- Every service defines a health check.
- The Svix server uses its own `svix` database in `postgres` and uses `redis` for its queue and cache.
- `.env.example` lists every variable the stack reads, with empty `SVIX_JWT_SECRET` and `POSTGRES_PASSWORD` values.
- `npm run stack:env` writes `.env` from `.env.example` and fills each empty secret with 32 random bytes in hex. It leaves an existing `.env` unchanged.
- Deviation at P2: the script also fills `POSTGRES_PASSWORD`, so the repo holds no database password either.
- `npm run stack:up` runs `stack:env`, then `docker compose up --detach --wait --wait-timeout 120`. `npm run stack:down` stops the stack.
- `.env` is git-ignored.

## Acceptance Criteria
- [ ] AC-1: Env file on first run
  - Given no `.env` exists
  - When the `ensure-env` script runs
  - Then `.env` holds every line of `.env.example`
  - And `SVIX_JWT_SECRET` and `POSTGRES_PASSWORD` each hold 64 hex characters
- [ ] AC-2: Env file kept
  - Given an `.env` exists
  - When the `ensure-env` script runs
  - Then the file content stays unchanged
- [ ] AC-3: Stack healthy
  - Given the images are present and `.env` exists
  - When the developer runs `docker compose up --wait --wait-timeout 120`
  - Then the command exits 0 and every service reports healthy

## Input Validation

- [ ] Input source: filesystem path `.env.example`
- [ ] Allowed character pattern: `[A-Za-z0-9_=:/.@-]` per line, the script copies lines as they are and fills only an empty `SVIX_JWT_SECRET=` or `POSTGRES_PASSWORD=` line
- [ ] maximum length: 64 KiB, the script refuses a larger template
- [ ] Failure behaviour: exit 1 with a message when `.env.example` is missing
- [ ] Logging policy: raw value not logged. The script never prints the secret

## Dependencies
- REQ-001 for the test runner.
