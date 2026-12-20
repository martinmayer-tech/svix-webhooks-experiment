---
title: "Discovery - 0000025-end-to-end-proof"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000025-end-to-end-proof

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Eight components in `src/` beside nine archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8` at `6f0d4ec`, two commits past `origin/main` at `47ad832` after PR 11 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.8.0`, policy `max-component-version`. `api-events` is at 0.1.0. The other seven components are at 0.8.0.
- Roadmap row 10: "Playwright drives the full flow, and `docs/mac-run-guide.md` lists every check left for the Mac."
- The north star quality bar asks for system API tests throughout and Playwright tests for everything that can run end to end. Checks that cannot run in the cloud run on the Mac.
- Each existing system spec covers one part of the flow:
  - `req-201` (`core-api`): a write reaches a fake EventBridge.
  - `req-305` (dispatcher): `core-api` writes reach Svix as messages, through fake AWS.
  - `req-406` (portal): a Svix message reaches endpoints that the portal API registered, with each auth type.
  - `req-506` (receiver): Svix messages reach receivers, and the BFF lists them.
  - `req-605` (site): signed deliveries sent straight to a receiver show in the site.
  - `req-805` (tracing): six services send spans through a real ADOT collector.
- No spec drives one chain from a `core-api` write to a row in the partner site. No spec registers endpoints through the portal page and then reads the deliveries in the site.
- The portal page can sign in, register an endpoint with any of four auth types, and delete it (`req-405` AC-2).
- The receiver takes one auth type per instance. The BFF reads one receiver. The site reads one BFF.
- Fake AWS (`src/webhook-dispatcher/tests/system/fake-aws.ts`) speaks EventBridge `PutEvents` and SQS. The dispatcher and `core-api` both point at it in `req-305` and `req-805`.
- `docs/mac-run-guide.md` holds six checks:
  - EventBridge bus
  - Svix dispatch
  - Partner portal
  - Partner receiver and BFF
  - Partner site
  - CloudWatch tracing
- The guide has a `## Checks` list at line 10. It has no table that maps each north-star item to its cloud test and its Mac check.
- ADR-0016 sets five test-and-fix rounds after the roadmap rows. `plan/roadmap.md` lists no round row yet.
- Tests: 572 Vitest unit tests and 69 Playwright system tests passed in a clean clone at the end of row 9. This run's baseline is running.

## Environment probes

- Docker runs `pg` (Postgres 16) and `svix` (Svix server v1.105.0) on the host network. Svix answers on `127.0.0.1:8071`.
- The session has Playwright 1.63.0 and its Chromium.
- The ADOT collector image `amazon/aws-otel-collector:v0.51.0` sits in the local Docker cache.
- The session holds 3 AWS credential variables. The agent flagged them in an earlier run and uses none of them.

## Backlog

- 0000017 (system tests that prove the full flow) serves this row. Its Kafka and Jaeger parts are moot under the north star.
- 0000011 (a consumer client for the REST API) names `resource-api` and `consumer-app` from an earlier initiative. The north star asks for neither. The `core-api` contract tests already prove the contract.
- 0000029, 0000031, 0000032, 0000033, 0000037, 0000039, 0000040, 0000042, 0000043, and 0000045 serve the test rounds (ADR-0016).
- 0000030 and 0000038 need a pack change.
