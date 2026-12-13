---
title: "Acceptance Evidence - 0000023-partner-receiver-bff-site"
summary: "Checks, security, and execution evidence for the partner receiver and BFF PR."
---
# Acceptance Evidence - 0000023-partner-receiver-bff-site

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `fastify`, `svix`, and `yaml` are on no avoid list. `fastify` is a preferred HTTP framework |
| `npm audit --omit=dev` | 0 vulnerabilities over 91 production dependencies |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 441 passed, 0 failed (3 in `api-events`, 51 in `core-api`, 71 in `partner-bff`, 171 in `partner-portal`, 112 in `partner-receiver`, 33 in `webhook-dispatcher`) |
| System tests (`npm run test:system`) | 52 passed, 0 failed (38 in `core-api`, 6 in `partner-portal`, 5 in `partner-receiver`, 3 in `webhook-dispatcher`) against Svix server v1.105.0 |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 0.

P2 reworks: 1. The first full suite could not reach Svix after a container restart. The agent restarted Svix, and the second run passed.

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-501 settings and health | `src/partner-receiver/tests/unit/test-req-501-receiver-settings-and-health.test.ts`, and BFF blocks in `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` | Each spec waits on `/health` | yes |
| REQ-502 verified receipt | `src/partner-receiver/tests/unit/test-req-502-verified-receipt.test.ts` | `req-506-system-receiver-flow.spec.ts` AC-1 | yes |
| REQ-503 repeat and schema checks | `src/partner-receiver/tests/unit/test-req-503-repeat-and-schema-checks.test.ts` | `req-506-system-receiver-flow.spec.ts` AC-1 | yes |
| REQ-504 event read API | `src/partner-receiver/tests/unit/test-req-504-event-read-api.test.ts` | `req-506-system-receiver-flow.spec.ts` AC-1 | yes |
| REQ-505 BFF views | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` | `req-506-system-receiver-flow.spec.ts` AC-1 | yes |
| REQ-506 system receiver flow | none | `src/partner-receiver/tests/system/req-506-system-receiver-flow.spec.ts`, 5 | yes |
| REQ-507 Mac receiver check | `src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts`, 13 | none | yes |

## Measures

| Measure | Target | Result |
|---------|--------|--------|
| Receipt p95, 200 signed deliveries | under 50 ms | 2 ms |
| Delivery delay p95, 20 Svix messages | under 2 s | 7 ms |
| BFF list p95, 100 calls with 1000 events | under 100 ms | 4 ms |

## Security

No critical or high finding. Two medium findings stay open for a local proof:

- S-001: the BFF has no `Host` header check, so DNS rebinding can reach it from a local browser.
- S-002: the receiver serves plain HTTP, and the Mac guide binds it to all interfaces.

Backlog entry 0000042 holds S-001 to S-005, S-007, S-008, and S-011 for production. See `plan/current/security-report.md`.

## Execution

The agent ran PostgreSQL 16, Svix server v1.105.0, the portal, four receivers, and two BFFs. It verified all 20 criteria by observation:

- Each auth option accepted its right header and refused a wrong one with 401.
- A bad signature and a stale timestamp each got 401 with no detail.
- A repeat kept one event. A schema break got 400, and a body over 256 KiB got 413.
- The read API refused a missing or wrong token. It paged, filtered, and evicted the oldest event at the cap.
- The BFF added `resource` and `action`, kept CORS to one origin, and returned 502 with the receiver stopped.
- The Mac guide section ran end to end on Docker Engine. The BFF listed the delivered `product.created` event.
- No log line held a secret or a token.

Docker Desktop on a Mac did not run the guide. Docker Engine on Linux did. See `plan/current/verification-report.md`.

## Search evidence

No report named a missing program. The agent started the Docker daemon in the session with `dockerd`. `docker` and `dockerd` resolved under `/usr/bin`.

## Docs edit pass

- Changed docs: 28 user-facing files under `docs/`, `src/README.md`, `src/partner-receiver/docs/`, and `src/partner-bff/docs/`.
- Cycles: 2. The pass made 6 prose edits in 6 files, and it found no fact that disagreed with the code.
- Final `prose-check.mjs` exit code: 0.
