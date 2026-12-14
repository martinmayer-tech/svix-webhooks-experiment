---
title: "Verification Report - 0000023-partner-receiver-bff-site"
summary: "Each acceptance criterion checked against running receivers, a running BFF, a real Svix server, and the Mac guide steps under Docker Compose."
---
# Verification Report - 0000023-partner-receiver-bff-site

## What ran

- The Docker daemon in the session, started by the agent. The container restart during the run stopped it once, and the agent started it again.
- PostgreSQL 16 and Svix server v1.105.0 as containers on the host network. Svix listened on `127.0.0.1:8071` with a loopback allowlist and a throwaway JWT secret made for the session.
- Receivers through `node --import tsx src/server.ts` on ports 3310 to 3313, one for each auth option. Each had a random `whsec_` signing secret and a random read token.
- BFFs on ports 3410 and 3411, pointed at a receiver on loopback.
- A Node script sent each request with `fetch`. It signed deliveries with the `svix` 2.11.2 `Webhook.sign` call.
- For the Mac guide, the agent ran the "Partner receiver and BFF check" section as written, in one bash script. It used the dispatcher Compose file, the portal, one receiver, and one BFF.
- The agent stopped every process and removed every container it started for the checks. It then restarted its own Svix and Postgres containers.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-9, REQ-501 AC-1 valid settings | CLI | verified | Each receiver and BFF with valid settings logged `Server listening` on its port |
| REQ-501 AC-2 bad settings | CLI | verified | A 5-character `RECEIVER_READ_TOKEN` stopped the receiver with exit 1 and the message `RECEIVER_READ_TOKEN must hold at least 32 characters.` A BFF with no settings also exited 1 |
| REQ-501 AC-3 health | HTTP API | verified | `GET /health` returned 200 on both services. `GET /openapi.yaml` returned 200 on the receiver |
| Brief AC-1, REQ-502 AC-1 auth options | HTTP API | verified | The right header got 204 for `none`, `bearer`, `apiKey` (`X-Partner-Key`), and `basic`. A wrong Bearer token, a missing header, a wrong API key, and a wrong Basic password each got 401 |
| Brief AC-2, REQ-502 AC-2 signature and timestamp | HTTP API | verified | A bad `svix-signature` and a timestamp 10 minutes old each got 401 with `The request was refused.` and no detail |
| REQ-502 AC-3 no secret in logs | Side effect | verified | After the guide run, the receiver and BFF logs held 0 matches for the signing secret, the Bearer token, the read token, and the partner token |
| Brief AC-3, REQ-503 AC-1 repeat | HTTP API | verified | A second delivery of `msg_v1` got 204. The list then held 1 event with `stats.total` 1 |
| REQ-503 AC-2 schema break | HTTP API | verified | A `product.created` body with no `data` got 400 `VALIDATION_ERROR` |
| REQ-503 AC-3 size bounds | HTTP API | verified | A 262145-byte body got 413 `PAYLOAD_TOO_LARGE`. With `RECEIVER_MAX_EVENTS=3`, a fourth event evicted the oldest. The list read `msg_c10,msg_c9,msg_c8` |
| Brief AC-4, REQ-504 AC-1 read token | HTTP API | verified | `GET /v1/events` with no token or a wrong 40-character token got 401. The right token got 200 |
| REQ-504 AC-2 order, filter, and paging | HTTP API | verified | The list ran newest first. `limit=1` gave one event and a cursor, and the cursor gave the next event. `eventType=order.created` gave 0 events, and `eventType=not.a.type` got 400. `limit=0`, `limit=101`, and a malformed cursor each got 400 |
| REQ-504 AC-3 empty store and one event | HTTP API | verified | An empty store returned `{"data":[],"nextCursor":null,"stats":{"total":0,"byEventType":{}}}`. `GET /v1/events/msg_c9` returned 200, and an unknown id returned 404 |
| Brief AC-5, REQ-505 AC-1 views and summary | HTTP API | verified | `GET /v1/webhooks?limit=2` returned 2 views with `resource` `product` and `action` `created`. The allowed origin got `access-control-allow-origin` and `Vary: Origin`. Another origin got no CORS header. The summary read `total` 3 |
| REQ-505 AC-2 empty store and unknown id | HTTP API | verified | An empty store gave `{"data":[],"nextCursor":null}` and a summary with `total` 0. An unknown id returned 404 |
| Brief AC-6, REQ-505 AC-3 upstream faults | HTTP API | verified | With the receiver stopped, `GET /v1/webhooks` returned 502 `UPSTREAM_ERROR`. `limit=500` returned 400 |
| Brief AC-7, REQ-506 AC-1 one message per receiver | Side effect | verified | In the guide run, Svix delivered one message through a portal endpoint to the receiver. The BFF listed it once, and the summary read `total` 1 |
| Brief AC-8, REQ-506 AC-2 latency | System test run | verified | The clean clone run measured receipt p95 2 ms over 200, delivery delay p95 7 ms over 20, and BFF list p95 4 ms over 100 with 1000 events |
| REQ-506 AC-3 no secret leaves the services | Side effect | verified | The guide run log scan found 0 matches. The system test scans every log line and every BFF reply, and it passed |
| Brief AC-10, REQ-507 AC-1 guide section | CLI | verified | Each set-up and run step ran as written on Docker Engine and printed its stated output. The partner id began `app_`, the endpoint id `ep_`, and the secret prefix `whsec_` |
| Brief AC-10, REQ-507 AC-2 delivery check | Side effect | verified | Check step 1 listed one `product.created` view with `resource` `product`. Check step 2 returned `{"total":1,"byEventType":{"product.created":1}}` |

## Not verifiable

None.

## Limits of this run

- Docker Engine on Linux ran the Mac guide, not Docker Desktop on a Mac. `host.docker.internal` resolved to `172.17.0.1` through the Compose `host-gateway` entry.
- The script ran the guide in bash. Two points rest on zsh behaviour that this run did not observe: `kill %1 %2` and `${VAR:0:6}`.
