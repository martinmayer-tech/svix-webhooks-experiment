---
title: "Acceptance Evidence - 0000021-svix-webhook-dispatch"
summary: "Checks, security, and execution evidence for the Svix dispatch PR."
---
# Acceptance Evidence - 0000021-svix-webhook-dispatch

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `svix` and `@aws-sdk/client-sqs` are on no avoid list. Fastify's `pino` logger serves the dispatcher |
| `npm audit` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 87 passed, 0 failed (3 in `api-events`, 51 in `core-api`, 33 in `webhook-dispatcher`) |
| System API tests (`npm run test:system`) | 41 passed, 0 failed (38 in `core-api`, 3 in `webhook-dispatcher` against a real Svix server) |
| Clean clone of `HEAD` | All five steps exit 0. No OS gap |
| Baseline | No failures before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 1, the Compose port binding (S-001). P2 reworks: 4 (see the build log).

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-301 event type registry | `src/webhook-dispatcher/tests/unit/test-req-301-event-type-registry.test.ts`, 5 | `req-305-system-dispatch-flow.spec.ts` AC-1 | yes |
| REQ-302 SQS consumer | `test-req-302-sqs-consumer.test.ts`, 9 | `req-305-system-dispatch-flow.spec.ts` AC-2 | yes |
| REQ-303 Svix sender | `test-req-303-svix-sender.test.ts`, 8 | `req-305-system-dispatch-flow.spec.ts` AC-2 | yes |
| REQ-304 settings and health | `test-req-304-dispatcher-settings-and-health.test.ts`, 7 cases, 10 runs | Playwright waits on `/health` | yes |
| REQ-305 system dispatch flow | none | `src/webhook-dispatcher/tests/system/req-305-system-dispatch-flow.spec.ts`, 3 | yes |
| REQ-306 Mac dispatch check | none | none | not-verifiable in the cloud. `docs/mac-run-guide.md` holds the check |

## Measures

| Measure | Target | Result |
|---------|--------|--------|
| NFR-001 dispatch delay p95, 50 events | under 2 s | 939 ms in the clean clone run |
| `core-api` order create p95, 200 creates | under 100 ms | 2.51 ms |

## Security

No critical or high finding. P3 fixed the one medium finding, S-001: the Compose file now binds Svix to loopback. The review accepts or mitigates seven low findings. See `plan/current/security-report.md`.

## Execution

The agent ran Svix server 1.105.0, the fake AWS server, the dispatcher, and `core-api` as separate processes. It verified 8 of 9 brief criteria by observation:

- A `core-api` product write reached Svix as one `product.created` message.
- A repeat event made no second message.
- A Svix outage kept the message on the queue for 3 receives. After the restart it arrived once.
- The dispatcher deleted an invalid body, and its fake email reached no log.

Brief AC-8 is not-verifiable here: the Mac check needs AWS and Docker. See `plan/current/verification-report.md`.

## Search evidence

No report named a missing program. The session has no Docker daemon, so the agent ran the Svix binary from the image layers and the system PostgreSQL 16.

## Docs edit pass

- Changed docs: 14 user-facing files under `docs/` and `src/webhook-dispatcher/docs/`.
- Cycles: 1. The pass made 10 fixes in 9 files. The largest fixed a stale claim about the sender, and a missing `sqs:GetQueueUrl` action in the Mac guide.
- Final `prose-check.mjs` exit code: 0. `docs-check` ship: ok.
