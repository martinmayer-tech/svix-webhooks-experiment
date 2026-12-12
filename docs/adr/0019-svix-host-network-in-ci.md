---
title: "ADR 0019: run Svix on the CI host network with a loopback allowlist"
summary: "CI runs the Svix server with docker run on the host network and SVIX_WHITELIST_SUBNETS set to loopback, so tests can receive deliveries."
status: "proposed"
component: "partner-portal"
version: "0.5.0"
---
# ADR-0019 - Run Svix on the CI host network with a loopback allowlist

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0019-svix-host-network-in-ci.md`
**Date:** 2026-12-12T09:34:49Z

## Context

The portal tests must prove that a delivery carries the auth header. Svix blocks delivery to private addresses unless `SVIX_WHITELIST_SUBNETS` allows them. In CI, Svix runs as a service container. A service container can't reach a receiver on the runner's `127.0.0.1`.

## Decision

- CI starts Svix with `docker run --network host` in a step, in place of the service container.
- The step sets `SVIX_WHITELIST_SUBNETS` to `["127.0.0.1/32"]` and `SVIX_DB_DSN` to the PostgreSQL service on `127.0.0.1:5432`.
- The PostgreSQL service maps port 5432 to the host.
- Local runs and the Mac guide set the same allowlist.
- The production setting keeps the Svix default, which blocks private addresses.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Keep the service container and allow the Docker bridge subnet | No step change | The runner's bridge address is not fixed | Tests would guess an address |
| Receiver in its own service container | Stays in the service model | Tests can't read what it got without a new API | More moving parts for one check |
| Skip the delivery check in CI | No CI change | AC-7 only runs locally | The quality bar asks for tests throughout |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Its system tests receive deliveries in CI |
| webhook-dispatcher | Its system tests use the same Svix server |

## Consequences

**Positive:**
- One address, `127.0.0.1`, works in CI, locally, and on the Mac.

**Negative:**
- The CI job owns a container start and its health wait.

**Risks:**
- An allowlist copied to production would allow server-side request forgery to loopback. The Mac guide marks it as test-only.

## Related ADRs

- ADR-0015 - extends
