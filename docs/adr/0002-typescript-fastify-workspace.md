---
title: "ADR 0002: TypeScript, Fastify, and npm workspaces"
summary: "All services use TypeScript on Node 22 in one npm workspace, with Vitest and Playwright Test."
status: "proposed"
component: "core-api"
version: "0.1.0"
---
# ADR-0002 - TypeScript, Fastify, and npm workspaces

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000018-walking-skeleton
**Component:** core-api
**Decided by:** agent
**File:** `docs/adr/0002-typescript-fastify-workspace.md`
**Date:** 2026-12-07T22:38:58Z

## Context

The north star asks for six services, a portal, and a site. Svix and AWS both publish first-party TypeScript SDKs. The session has Node 22 and Playwright 1.63.0.

## Decision

- Every service uses TypeScript 6 on Node 22 in one npm workspace at the repo root. Each component in `src/` has its own `package.json`.
- HTTP services use Fastify 5.
- Unit tests use Vitest. System API tests and browser tests use Playwright Test, pinned to 1.63.0.
- Lint uses ESLint with `typescript-eslint`.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Go with Chi | Top stack rank, fast | Svix and AWS SDKs are fine in Go, but the site needs TypeScript anyway | Two languages for one proof |
| Express | Familiar | No built-in schema validation | Fastify validates against the contract |
| Jest | Common | Slower on TypeScript | Vitest runs TypeScript with no build |

## Affected Components

| Component | Impact |
|-----------|--------|
| core-api | First component on the stack |

## Consequences

**Positive:**
- One language and one lockfile for every service and test.

**Negative:**
- One lockfile couples the dependency upgrades of all components.

**Risks:**
- A Playwright upgrade can drift from the installed browser build.

## Related ADRs

- ADR-0001 - related-to
