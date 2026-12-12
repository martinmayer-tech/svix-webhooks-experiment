---
title: "ADR 0015: use the svix SDK 2.11.2 against Svix server v1.105.0 on PostgreSQL 16"
summary: "The dispatcher calls Svix through the official SDK. Tests, CI, and the Mac run the open-source server with PostgreSQL."
status: "proposed"
component: "webhook-dispatcher"
version: "0.4.0"
---
# ADR-0015 - Use the svix SDK 2.11.2 against Svix server v1.105.0 on PostgreSQL 16

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000021-svix-webhook-dispatch
**Component:** webhook-dispatcher
**Decided by:** agent
**File:** `docs/adr/0015-svix-sdk-and-server.md`
**Date:** 2026-12-12T03:12:49Z

## Context

The north star asks for a proof of Svix and allows the one database Svix needs. The dispatcher needs a Svix client, and the tests need a Svix server. This session has no Docker daemon. GitHub Actions runners have Docker.

## Decision

- `webhook-dispatcher` adds `svix` 2.11.2, the latest stable release at registry.npmjs.org on 2026-12-12.
- Tests, CI, and the Mac run `svix/svix-server:v1.105.0`, the newest semver tag on Docker Hub on 2026-12-12, with `postgres:16`.
- The server uses the memory queue and cache, so no Redis.
- CI runs both as service containers. In this session the agent runs the binary from the image layers against the local PostgreSQL 16.
- The tests sign an HS256 token from `SVIX_JWT_SECRET`, which CI makes per run. The repo holds no token or secret.
- The dispatcher reads `SVIX_SERVER_URL` and `SVIX_AUTH_TOKEN` and sets a 5 s request timeout.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Svix Cloud | No server to run | Needs an account and a token in CI, and sends test data out | The proof must run offline |
| Hand-written HTTP calls | No new dependency | Re-implements paging, retries, and types | The SDK owns the API shape |
| A fake Svix in tests | Fast, no database | Proves nothing about Svix itself | The north star asks to prove Svix |
| Redis for the Svix queue | Matches a production setup | A second store, which the north star limits | The memory queue fits a proof |

## Affected Components

| Component | Impact |
|-----------|--------|
| webhook-dispatcher | New runtime dependency and two settings |
| .github/workflows/ci.yml | Two service containers and their settings |

## Consequences

**Positive:**
- The system tests prove the flow against the real Svix API.
- CI needs no Svix account and holds no lasting secret.

**Negative:**
- CI starts two containers, which adds time.
- The memory queue loses pending deliveries when the server restarts.

**Risks:**
- The server is slow to start in CI. The risk register tracks it as R-002.

## Related ADRs

- ADR-0006 - related-to
- ADR-0014 - related-to
