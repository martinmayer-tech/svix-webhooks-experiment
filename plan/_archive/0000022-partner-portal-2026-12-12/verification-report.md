---
title: "Verification Report - 0000022-partner-portal"
summary: "Each acceptance criterion checked against a running portal, a real Svix server, a local receiver, Chromium, and the Mac guide steps under Docker Compose."
---
# Verification Report - 0000022-partner-portal

## What ran

- The Docker daemon in the session, started by the agent. Docker Engine 29.9.3 with Compose v5.7.1.
- PostgreSQL 16 and Svix server v1.105.0 as containers on the host network. Svix listened on `127.0.0.1:8071` with a loopback allowlist and a throwaway JWT secret made for the session.
- The portal through `npx tsx src/server.ts` on `127.0.0.1:3201`, with `PORTAL_ALLOW_HTTP=true` and a random operator token.
- A Node receiver on `127.0.0.1:4001` that recorded the path, the `Authorization` header, the `X-Partner-Key` header, and whether `svix-signature` was present.
- `curl` sent each request. A Playwright script drove Chromium through the page.
- For the Mac guide, the agent followed the portal section with the dispatcher Compose file. The run terminal was a fresh shell that held only the variables the guide exports.
- The agent stopped every process and removed every container it started after the checks.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-9, REQ-401 AC-1 and AC-2 settings | CLI | verified | A 5-character `PORTAL_OPERATOR_TOKEN` stopped the start with exit 1 and the message `PORTAL_OPERATOR_TOKEN must hold at least 32 characters.` Valid settings logged `Server listening` |
| Brief AC-9, REQ-401 AC-3 health | HTTP API | verified | `GET /health` returned 200 `{"status":"ok"}` |
| Brief AC-1, REQ-402 AC-1 create | HTTP API | verified | `POST /v1/partners` returned the keys `createdAt`, `id`, `name`, and `token`. The token starts with `pp.` |
| Brief AC-1, REQ-402 AC-2 list | HTTP API | verified | `GET /v1/partners` returned 7 partners. The body held no `token` and no hash field |
| Brief AC-1, REQ-402 AC-3 reissue | HTTP API | verified | After `POST /v1/partners/{id}/token`, the old token got 401 and the new token got 200 |
| Brief AC-2, REQ-403 AC-1 missing or wrong token | HTTP API | verified | No token, a wrong secret, and the operator token on `/v1/endpoints` each got 401 |
| Brief AC-2, REQ-403 AC-2 isolation | HTTP API | verified | Partner B got 404 on read and on delete of an endpoint of partner A. Partner B's list was empty |
| REQ-403 AC-3 no token in the logs | Side effect | verified | The 63-line portal log held 0 matches for both partner tokens, the operator token, and the four auth secrets |
| Brief AC-3 and AC-4, REQ-404 AC-1 auth options | HTTP API | verified | `none`, `bearer`, `apiKey`, and `basic` each returned 201. The view named the type, plus `headerName` for `apiKey` and `username` for `basic`. No reply held a secret |
| Brief AC-5, REQ-404 AC-3 care | HTTP API | verified | List and read returned 200. `PUT /auth` to `basic` returned 200 with `username` only. `/secret` returned a `whsec_` value. Delete returned 204, and a later read returned 404 |
| Brief AC-6, REQ-404 AC-2 bad input | HTTP API | verified | 400 `VALIDATION_ERROR` named `url` for an `ftp` URL and a URL with a password. It named `auth.headerName` for `Svix-Id` and for a CR LF name, `auth.token` for a missing token, and `eventTypes.0` for an unknown type |
| Brief AC-7, REQ-406 AC-1 delivery headers | Side effect | verified | One Svix message gave 4 deliveries with a signature. `/bearer` got `Bearer verify-bearer-secret`. `/basic` got the Basic value of `verifier` and its password. `/apikey` got `X-Partner-Key` with the key. `/none` got no auth header |
| REQ-406 AC-2 secrets hidden | HTTP API | verified | No portal reply after create held a secret. Partners stayed apart, as in REQ-403 AC-2 |
| REQ-406 AC-3 registration latency | System test run | verified | The clean clone run measured a p95 of 16 ms over 20 registrations, under the 500 ms target |
| REQ-405 AC-1 page headers | HTTP API | verified | `GET /` returned `content-security-policy: default-src 'self'; frame-ancestors 'none'` and `x-content-type-options: nosniff` |
| Brief AC-8, REQ-405 AC-2 browser flow | Web UI | verified | Chromium signed in with a partner token. The list read `No endpoints yet.` and the token field emptied. A Bearer endpoint registration listed `(Bearer token, all event types)` with no secret, and the secret field emptied. Delete restored the empty list. Neither storage area held the token |
| REQ-405 AC-3 bad token message | Web UI | verified | A wrong token showed `The token is missing or wrong.` The only console error was the expected 401 resource load |
| Brief AC-10, REQ-407 AC-1 guide section | CLI | verified | Each set-up and run step ran as written on Docker Engine and printed its stated output |
| Brief AC-10, REQ-407 AC-2 delivery check | Side effect | verified after rework | The first run failed. Run step 5 got 401, and Svix logged `Connect` errors to `127.0.0.1:4000`. After the fix, the receiver printed `Authorization: Bearer check-bearer-secret` |

## Rework found by execution

- REQ-407: the run terminal never exported `SVIX_AUTH_TOKEN`, so run step 5 got 401. The guide now exports both tokens in that terminal.
- REQ-407: Svix in Compose has its own loopback, so a receiver on the host loopback never got the delivery. The guide now finds the `host.docker.internal` address, allows it, and binds the receiver to all interfaces. The Compose file maps that name to the host gateway for Docker Engine.

## Not verifiable

- REQ-407 on Docker Desktop for Mac: the session runs Docker Engine on Linux. There `host.docker.internal` resolved to `172.17.0.1`. Docker Desktop sets the name itself, so the same steps apply. The human confirms the address on the Mac with set-up step 1.

## Other observation

- The dispatcher delay p95 was 474 ms over 50 events on a fresh Svix database. P2 measured 1886 ms on a database with 49 stale applications. This supports the cause in backlog entry 0000039.
