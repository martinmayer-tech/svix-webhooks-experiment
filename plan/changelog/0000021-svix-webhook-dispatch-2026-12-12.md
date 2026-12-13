# Changelog (0000021-svix-webhook-dispatch, 12 DEC 2026)

**Feature:** Svix webhook dispatch from EventBridge
**Version:** 0.4.0
**PR:** [#6](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/6). The north-star skill sets the link in its post-merge commit

## What changed

- A new service, `src/webhook-dispatcher`, moves `core-api` events from an SQS queue into Svix.
- At start it creates or updates the 11 event types in Svix, each with its JSON Schema from `api-events`.
- It long-polls the queue, checks each EventBridge event against its schema, and sends it to every Svix application. The message `eventId` is the event id, so Svix refuses a repeat with 409.
- It deletes a queue message only after every send succeeds. A failed send leaves the message for SQS to return. An invalid body gets an error log line and a delete.
- The sender keeps at most 8 Svix calls in flight per batch.
- Settings: `SQS_QUEUE_URL`, `AWS_REGION`, `SQS_ENDPOINT`, `SQS_WAIT_SECONDS`, `SVIX_SERVER_URL`, `SVIX_AUTH_TOKEN`, `PORT`, and `HOST`. `GET /health` reports liveness.
- A test-only fake speaks `PutEvents` and the SQS JSON protocol. Three Playwright specs drive `core-api` writes into a real Svix server.
- CI runs PostgreSQL 16 and Svix server v1.105.0 as service containers.
- `src/webhook-dispatcher/deploy/compose.yaml` runs Svix on the Mac. `docs/mac-run-guide.md` gains a Svix dispatch check.
- New dependencies: `svix` 2.11.2 and `@aws-sdk/client-sqs` 3.1189.0. ADR-0013 to ADR-0015 record the queue, the tenancy, and the Svix choices.

## Why

The north star asks for a proof of Svix as the way partners receive webhooks from API events. Row 3 put the events on Amazon EventBridge. This row turns each event into a Svix message for every partner application. Row 5 lets partners register their endpoints.

## Deviations

- `svix` 2.11.2 has no `eventType.update`, so the registry calls `eventType.upsert` after a 409. The request timeout option is `requestTimeout`.
- The plan sent each event to each application one call at a time. With 19 local applications the dispatch p95 reached 2040 ms. An unbounded burst reached 6660 ms. A pool of 8 calls in flight gives 732 ms with 22 applications.
- The improvement review found that a failed delete stopped the rest of the batch. Each delete now logs its own failure, and a test pins it.
- P3 bound the Compose Svix port to loopback (security finding S-001).
- `docs-check` treats a version in `docs/architecture-overview.md` as a history marker, so the overview names no Svix version.

## Validation results

- Clean clone of `HEAD`: lint, type check, 87 unit tests, and 41 system tests pass.
- P3 verified 8 of 9 brief criteria against running processes and a real Svix server, including a Svix outage and restart. AC-8, the Mac check, is `not-verifiable` without AWS and Docker.
- Dispatch delay p95 was 939 ms over 50 events in the clean clone run. The target is 2 s.
- Security: no critical or high finding. P3 fixed the one medium finding.

## Skipped phases

None
