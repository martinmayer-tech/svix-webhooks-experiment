---
title: "Verification Report - 0000021-svix-webhook-dispatch"
summary: "Each acceptance criterion checked against a running dispatcher, core-api, the fake AWS server, and a real Svix server."
---
# Verification Report - 0000021-svix-webhook-dispatch

## What ran

- Svix server 1.105.0, from the `svix/svix-server:v1.105.0` image layers, on `127.0.0.1:8071` against the local PostgreSQL 16. It used a throwaway JWT secret made for the session.
- The fake AWS server through `npx tsx tests/system/fake-aws.ts` on `127.0.0.1:4029`.
- The dispatcher through `npx tsx src/server.ts` on `127.0.0.1:3199`, with `SQS_WAIT_SECONDS=1`, the fake as SQS endpoint, and the dummy pair `test` and `test`.
- `core-api` through `npx tsx src/server.ts` on `127.0.0.1:3299`, with the publisher on and the fake as EventBridge endpoint.
- `curl` sent each request. A Python one-liner counted Svix messages and event types from the JSON.
- The agent stopped and started its own Svix process for the outage check. It stopped every process after the checks.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-301 event types | HTTP API | verified | After the dispatcher start, `GET /api/v1/event-type/?with_content=true` listed 11 types with a schema under `schemas["1"]` |
| Brief AC-2, REQ-303 fan-out | HTTP API | verified | Svix held 26 applications. One queued `category.created` event gave the new application one message with `eventId` equal to the event id |
| Brief AC-3, REQ-303 repeat | HTTP API | verified | Two copies of one event through the fake queue left one message for that `eventId`, and queue depth 0 |
| Brief AC-4, REQ-302 failure keeps the message | Side effect | verified | With Svix stopped, the fake queue held the message at `receiveCount` 3 after 6 s. The dispatcher logged 3 `dispatch failed` lines. After the Svix restart, depth fell to 0 and Svix held 1 message for the event |
| Brief AC-5, REQ-302 invalid body | Side effect and log | verified | A `customer.created` body with no `id` or dates in `data` left depth 0. The log held one `event rejected` line and 0 matches for the fake name or email |
| Brief AC-6, REQ-304 settings and health | CLI and HTTP API | verified | No settings: exit 1, `SQS_QUEUE_URL is not set`. `SQS_WAIT_SECONDS=21`: exit 1 with the variable named, and 0 matches for the token sentinel. `GET /health` returned `{"status":"ok"}` |
| Brief AC-7, REQ-305 write to webhook | HTTP API | verified | `POST /api/v1/products` on `core-api` returned 201. Svix then held one `product.created` message for that product, with `eventId` equal to `payload.id` |
| REQ-305 AC-3, NFR-001 dispatch delay | System test run | verified | The clean clone run measured a p95 of 939 ms over 50 events, under the 2 s target |
| Brief AC-8, REQ-306 Mac guide | Document | not-verifiable | The session has no AWS account and no Docker daemon. `docs/mac-run-guide.md` lists the queue, rule, run, check, and clean-up steps for the Mac. The compose file parses as YAML |

## Not verifiable

- Brief AC-8, REQ-306: the Mac check needs an AWS account and Docker. The human runs it from `docs/mac-run-guide.md`.
