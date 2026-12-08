---
title: "Verification Report - 0000020-eventbridge-api-events"
summary: "Each acceptance criterion checked against a running core-api and the local fake EventBridge."
---
# Verification Report - 0000020-eventbridge-api-events

## What ran

- The fake EventBridge through `npx tsx tests/system/fake-eventbridge.ts` on `127.0.0.1:4311`.
- `core-api` through `npx tsx src/server.ts` on `127.0.0.1:3311`, with a random key made for the run. Its settings were `EVENTS_PUBLISHER=eventbridge`, bus `verify-bus`, region `eu-west-2`, the fake as endpoint, and the dummy pair `test` and `test`.
- A shell script in the scratchpad sent each request with `curl`. It read the fake's recorded entries through `GET /_events`.
- A `tsx` one-liner parsed each recorded `Detail` and ran `validateEvent` on it.
- Separate starts of `core-api` checked the settings errors and the `none` publisher.
- The agent stopped every process after the checks.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-001 AC-1 eleven schemas | File and CLI | verified | `src/api-events/schemas/` holds 11 files. The validator's type error lists the same 11 types |
| REQ-001 AC-2 valid and invalid events | CLI | verified | A `product.deleted` sample returned `valid: true`. The same sample with `data.extra` returned an error that names `extra` |
| REQ-001 AC-3 unknown type | CLI | verified | `type: product.archived` returned `valid: false` |
| REQ-002 AC-1 one event per write | HTTP request and fake inspection | verified | 12 successful writes gave 12 entries in write order, covering all 11 types. Each `Detail` passed `validateEvent` |
| REQ-002 AC-2 data matches the response | HTTP request and fake inspection | verified | `order.created` and `order.status-changed` arrived after the 201 and 200. The unit test compares the bodies field for field |
| REQ-002 AC-3 refused writes | HTTP request and fake inspection | verified | A duplicate slug returned 409, an unknown customer 422, and `pending` to `delivered` 409. 15 writes in all gave 12 entries, so the 3 refusals sent none |
| REQ-003 AC-1 batches of 10 | Log inspection | verified | Every entry had `Source` `core-api`, the event type as `DetailType`, and `EventBusName` `verify-bus`. The 23-event split into 10, 10, and 3 is unit-only, because HTTP writes arrive one at a time |
| REQ-003 AC-2 retry with backoff | HTTP request and fake inspection | verified | With 2 forced failures, the order returned 201 in 1.4 ms. The `product.created` and `order.created` entries then arrived |
| REQ-003 AC-3 no body in the logs | Log inspection | verified | The server log held 15 `event batch sent` lines and 0 lines with a customer name or email |
| REQ-004 AC-1 default is none | Process start | verified | With no publisher variable, the start log named publisher `none`. A category create returned 201 |
| REQ-004 AC-2 missing setting | Process start | verified | `eventbridge` with no `EVENT_BUS_NAME` exited 1 with a line that names `EVENT_BUS_NAME` |
| REQ-004 AC-3 unknown publisher | Process start | verified | `kafka` exited 1 with a line that names `EVENTS_PUBLISHER`, `none`, and `eventbridge`. An `ftp://` endpoint also exited 1 |
| REQ-005 AC-1 to AC-3 system flow | Playwright run | verified | The clean clone ran 38 system specs with 0 failures. Create p95 was 2.50 ms, and write-to-arrival p95 was 3.00 ms in P2 |
| REQ-006 AC-1 Mac steps listed | none | not-verifiable | The session has no AWS account. `docs/mac-run-guide.md` lists set-up, run, check, and clean-up steps. The human runs them on the Mac |
| REQ-006 AC-2 no secrets | Diff scan | verified | A pattern scan of the diff found no access key and no 12-digit account id. The guide uses `{account-id}` and `{region}` placeholders |

## Verify cycles

1. The first script set the API key in a background subshell, so `core-api` exited 1 on a missing `CORE_API_KEYS`. The script now sets the key first.
2. The second script sent `content-type: application/json` on the deletes with no body, and Fastify returned 400. `src/core-api/docs/quirks.md` records this behaviour. A stale server from the first script also held the port. The script now sends the header only with a body and stops every server by name.
