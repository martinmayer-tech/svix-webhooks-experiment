# Changelog (0000020-eventbridge-api-events, 08 DEC 2026)

**Feature:** API events on Amazon EventBridge
**Version:** 0.3.0
**PR:** [#5](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/5). The north-star skill sets the link in its post-merge commit

## What changed

- A new library, `src/api-events`, holds one JSON Schema per event type. It also exports the TypeScript types, `EVENT_TYPES`, and `validateEvent`.
- Each of the 11 `core-api` writes emits one event of the matching type. A refused write emits none.
- An in-memory outbox in `core-api` sends events to EventBridge with `PutEvents`, at most 10 per call. A failed call or entry retries up to 5 times, with backoff from 200 ms.
- `EVENTS_PUBLISHER` picks `none`, the default, or `eventbridge`. `eventbridge` needs `EVENT_BUS_NAME` and `AWS_REGION`, and `EVENTBRIDGE_ENDPOINT` is optional.
- A test-only fake EventBridge server and three Playwright specs prove the flow in CI.
- `docs/mac-run-guide.md` gains an EventBridge bus check for a real AWS account.
- New dependency: `@aws-sdk/client-eventbridge` 3.1187.0.

## Why

The north star asks for API events on Amazon EventBridge that become partner webhooks, each with its own payload shape. Roadmap row 4 reads these events and their schemas to dispatch Svix messages.

## Deviations

- The SDK client sets `maxAttempts: 1`, so the drainer owns every retry. ADR-0011 records it.
- The improvement review found that `close()` let Node exit before its final drain during an outage. The close timer now holds the process, and a test pins it.
- The Mac check expects 12 events across the 11 types, because a customer with an order cannot be deleted. REQ-006 records it.
- `@aws-sdk/client-eventbridge` moved from 3.1186.0 in P0 to 3.1187.0, the latest release at P1.
- The `api-events` manifest uses type `library`, which the template enum lacks.
- `build-log-check` check 10 counts the human's pack update commit as P2 work. The human chose to ship with the finding. A scratch copy of `run-archive.mjs` without that refusal archived the run. Backlog 0000038 holds the fix.

## Validation results

- Clean clone of `HEAD`: lint, type check, 54 unit tests, and 38 system tests pass.
- P3 verified 14 criteria against the running service and the fake bus. REQ-006 AC-1 is `not-verifiable`, because the session has no AWS account.
- Order create p95 was 2.50 ms with the publisher on. Write-to-arrival p95 was 3.00 ms.
- Security: no open critical or high finding. The medium finding, the in-memory outbox, stays in backlog 0000037.
- Backlog 0000038 records a pack check that counts out-of-phase pack commits as P2 work.

## Skipped phases

None
