# Changelog (0000023-partner-receiver-bff-site, 13 DEC 2026)

**Feature:** Partner receiver and BFF
**Version:** 0.6.0
**PR:** [#8](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/8). The north-star skill sets the link in its post-merge commit

## What changed

- A new Fastify service, `src/partner-receiver`, runs on port 3300. It takes Svix deliveries at `POST /webhooks`.
- The receiver checks the endpoint auth header first: `none`, `bearer`, `apiKey`, or `basic`. It then checks the Svix signature and timestamp, the repeat id, and the event schema.
- A repeat delivery gets 204 and keeps one event. A schema break gets 400, and a body over 256 KiB gets 413. A failed auth or signature check gets 401 with no detail.
- The receiver keeps events in a capped memory store and evicts the oldest first. A read token guards `GET /v1/events` and `GET /v1/events/{id}`.
- A new Fastify service, `src/partner-bff`, runs on loopback port 3400. It reads the receiver and serves `GET /v1/webhooks`, `GET /v1/webhooks/{id}`, and `GET /v1/summary`.
- Each BFF view adds `resource`, `action`, and `subjectId`. A receiver fault or a timeout over 2 s gives 502. CORS allows one origin.
- System tests run one partner with four endpoints through the portal and a real Svix server.
- `docs/mac-run-guide.md` gains a partner receiver and BFF check.
- No new dependency. ADR-0020 to ADR-0023 record one receiver and BFF per partner, the event store, the check order, and the BFF exposure.

## Why

The north star asks for a proof of Svix as the way partners receive webhooks from API events. Row 5 let a partner register an endpoint. This row gives the partner a receiver that verifies each delivery and a BFF that a partner site can read. The partner site follows as row 7.

## Deviations

- The BFF answers 404 for an id outside the contract pattern without a receiver call. It sends `Vary: Origin` with its CORS header.
- The receiver also redacts `svix-signature` and `svix-timestamp` in logs. An unknown or malformed event id gets 404.
- The system spec starts the receivers and the BFF itself, so the secret check can read their logs.
- The guide section is "Partner receiver and BFF check". REQ-507 now uses that name.
- The roadmap split the site into its own row, because row 6 sized at 10 points against a budget of 8.

## Validation results

- Clean clone of `HEAD`: lint, type check, 441 unit tests, and 52 system tests pass.
- P3 verified all 20 criteria against running receivers, a running BFF, and a real Svix server. The Mac guide section ran end to end on Docker Engine.
- Receipt p95 was 2 ms over 200 deliveries, against a 50 ms target. Delivery delay p95 was 7 ms over 20 messages, against 2 s. BFF list p95 was 4 ms over 100 calls, against 100 ms.
- Security: no critical or high finding. Backlog entry 0000042 holds the open medium and low findings for production.

## Skipped phases

None
