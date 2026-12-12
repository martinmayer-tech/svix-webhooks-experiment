---
title: "Acceptance Evidence - 0000022-partner-portal"
summary: "Checks, security, and execution evidence for the partner portal PR."
---
# Acceptance Evidence - 0000022-partner-portal

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `fastify`, `svix`, and `yaml` are on no avoid list. `fastify` is a preferred HTTP framework |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 258 passed, 0 failed (3 in `api-events`, 51 in `core-api`, 171 in `partner-portal`, 33 in `webhook-dispatcher`) |
| System tests (`npm run test:system`) | 47 passed, 0 failed (38 in `core-api`, 6 in `partner-portal`, 3 in `webhook-dispatcher`) against Svix server v1.105.0 |
| Clean clone of `HEAD` | All five steps exit 0, twice. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 2, both on REQ-407.

- Cycle 1: the semantic check found no test for REQ-407. A guide test now covers AC-1 and AC-2.
- Cycle 2: the guide failed when run. It now exports both tokens in the run terminal and delivers through `host.docker.internal`. The Compose file maps that name for Docker Engine.

P2 reworks: 6 (see the build log).

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-401 settings and health | `src/partner-portal/tests/unit/test-req-401-portal-settings-and-health.test.ts`, 34 | Playwright waits on `/health` | yes |
| REQ-402 partner onboarding | `test-req-402-partner-onboarding.test.ts`, 30 | `req-406-system-portal-flow.spec.ts` | yes |
| REQ-403 partner auth | `test-req-403-partner-auth.test.ts`, 22 | `req-406-system-portal-flow.spec.ts` AC-2 | yes |
| REQ-404 endpoint registration | `test-req-404-endpoint-registration.test.ts`, 72 | `req-406-system-portal-flow.spec.ts` AC-1 | yes |
| REQ-405 portal page | `test-req-405-portal-page.test.ts`, 4 | `src/partner-portal/tests/system/req-405-portal-page.spec.ts`, 3 | yes |
| REQ-406 system portal flow | none | `src/partner-portal/tests/system/req-406-system-portal-flow.spec.ts`, 3 | yes |
| REQ-407 Mac portal check | `test-req-407-mac-portal-check.test.ts`, 8 | none | yes |

## Measures

| Measure | Target | Result |
|---------|--------|--------|
| Endpoint registration p95, 20 registrations | under 500 ms | 14 ms in the second clean clone run |
| Dispatch delay p95, 50 events | under 2 s | 474 ms on a fresh Svix database |

## Security

No critical or high finding. Three medium findings stay open for a local proof:

- S-001: the portal serves plain HTTP.
- S-002: the auth routes have no rate limit.
- S-003: Svix stores custom key headers unmasked (R-009).

Backlog entry 0000040 holds S-001, S-002, S-004, S-005, and S-007 for production. See `plan/current/security-report.md`.

## Execution

The agent ran PostgreSQL 16, Svix server v1.105.0, the portal, and a local receiver. It verified every brief criterion by observation:

- Partner create, list, and reissue worked. A wrong or old token got 401, and a foreign endpoint id got 404.
- One Svix message reached four endpoints. Each carried its own auth header: Bearer, Basic, the API key, or none.
- No reply or log line held a token or a secret.
- Chromium signed in, registered a Bearer endpoint, saw it listed with no secret, and deleted it.
- The Mac guide portal section ran end to end on Docker Engine after the rework. The receiver printed `Authorization: Bearer check-bearer-secret`.

The guide on Docker Desktop for Mac is not-verifiable here. The session runs Docker Engine on Linux. See `plan/current/verification-report.md`.

## Search evidence

No report named a missing program. The agent started the Docker daemon in the session with `dockerd`. `docker` and `dockerd` resolved under `/usr/bin`.

## Docs edit pass

- Changed docs: 20 user-facing files under `docs/`, `src/README.md`, and `src/partner-portal/docs/`.
- Cycles: 1. The pass made 9 edits in 6 files.
- Final `prose-check.mjs` exit code: 0.
