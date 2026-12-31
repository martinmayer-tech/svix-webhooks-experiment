# partner-bff: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3400.

## Operations

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `listWebhooks` | `GET /v1/webhooks` | a signed-in site | 200 with `data` and `nextCursor`. Views come newest first |
| `getWebhook` | `GET /v1/webhooks/{id}` | a signed-in site | 200 with one view, 400 for a bad URL, or 404 |
| `getSummary` | `GET /v1/summary` | a signed-in site | 200 with `total`, `byEventType`, and `lastReceivedAt` |

Every route is a `GET`. Each one makes at most one receiver call.

## Auth

Each `/v1` route needs `Authorization: Bearer {BFF_SIGN_IN_TOKEN}` (ADR-0046). `/health` and `/openapi.yaml` need none.

- A missing or wrong token gets 401 with `WWW-Authenticate: Bearer`. The BFF then makes no receiver call.
- After 20 wrong tokens in a minute, the address gets 429, even with the right token. A request with no token gets 401 and does not count.
- One token serves everyone at the partner. To change it, restart the BFF with a new value.

The BFF sends `Authorization: Bearer {RECEIVER_READ_TOKEN}` to the receiver only. No reply body or header holds the token.

## Host names

The BFF serves only the host names on its allowlist (ADR-0046, REQ-1702). A web page can point its own name at this address, and this check stops it.

- The list holds `localhost`, `127.0.0.1`, `[::1]`, a specific `HOST`, and each name in `BFF_ALLOWED_HOSTS`.
- The check ignores the port and the letter case.
- Any other name gets 421 `MISDIRECTED_REQUEST`. `/health` answers any name.
- Two `Host` headers get 400, even when they match.
- An HTTP/1.0 request with no `Host` passes, because no browser sends one.

## Webhook view

A view holds the stored event fields `id`, `eventId`, `eventType`, `occurredAt`, `receivedAt`, and `data`. It adds these:

- `resource`: `product`, `category`, `customer`, or `order`, from the event type.
- `action`: `created`, `updated`, `deleted`, or `status-changed`, from the event type.
- `subjectId`: `data.id`, or `data.order.id` for `order.status-changed`.

## List query

`GET /v1/webhooks` takes the receiver list query. The BFF checks it before the receiver call.

- `limit` takes 1 to 100. The default is 20.
- `cursor` takes 1 to 200 base64url characters that decode to JSON `{ "s": n }`, with `n` a safe whole number of 1 or more. This is the receiver rule (ADR-0031). A cursor that breaks it gets 400 with a `cursor` detail and no receiver call. The BFF passes a valid cursor to the receiver unchanged.
- `eventType` takes one of the 11 event types.
- A repeated parameter gets 400.

## Summary

`GET /v1/summary` makes one receiver list call with `limit` 1. `total` and `byEventType` come from the receiver `stats`. `lastReceivedAt` is the `receivedAt` of the newest event, or `null` for an empty store.

The summary sends a fixed query, so a receiver 400 there means the receiver broke its contract. The BFF answers 502 `UPSTREAM_ERROR` (ADR-0037, REQ-1304).

## CORS

`BFF_ALLOWED_ORIGIN` names one origin. A request from that origin gets `Access-Control-Allow-Origin` with it. Every reply then also carries `Vary: Origin`. Unset, the BFF sends neither header. A preflight from that origin for a `/v1/` path gets 204. It lets the page send `GET` with `Authorization`, and the browser keeps the answer for 600 s. Any other preflight gets 404. A router error reply carries the same CORS headers as any other reply.

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. `details` lists `field` and `message` pairs.

| Status | Code | When |
|--------|------|------|
| 400 | `VALIDATION_ERROR` | The list query breaks the contract. `details` names each field. A receiver 400 on a `GET /v1/webhooks` call also gives 400, with no `details`. A path with a broken percent code also gets 400 |
| 400 | `VALIDATION_ERROR` | Raw HTTP that Node refuses, or an HTTP/1.1 request with no `Host`. The message is "The request cannot be read." See Raw HTTP errors (ADR-0039, REQ-1405) |
| 401 | `UNAUTHORIZED` | The sign-in token is missing or wrong |
| 404 | `NOT_FOUND` | No stored event has the id, the id is outside the contract pattern, the route does not exist, or a path part is over 1024 characters. An unknown route gets 404 before the body parser, whatever its body (ADR-0043, REQ-1503). If the unread body then holds a bad chunk, a raw 400 can follow on the same socket, which then closes. |
| 421 | `MISDIRECTED_REQUEST` | The `Host` header names a host off the allowlist. See Host names |
| 429 | `RATE_LIMITED` | An address sent over 600 requests, or 20 wrong tokens, in a minute. See Rate limits |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The reply carries one fixed message |
| 502 | `UPSTREAM_ERROR` | The receiver failed, replied outside its contract, or took over 2 s. A receiver 400 on a read call or a summary call also gives 502. The reply carries one fixed message |

A 502 logs one error line, `receiver call failed`, with the operation name and a fixed reason. The line holds no receiver text, URL, or token.

## Router errors

Fastify's router refuses some paths before any route or hook runs. So these replies also come before any receiver call (ADR-0032, REQ-1204):

- A path with a broken percent code gets 400 `VALIDATION_ERROR` "The request cannot be read.".
- A path part over 1024 characters gets 404 `NOT_FOUND` "The route does not exist.". Fastify raises 414 there, and the BFF maps it to 404.
- Any other router error gets 500 `INTERNAL_ERROR`. The log line names the error code only.
- Each of these replies carries `X-Content-Type-Options: nosniff`.
- Each of these replies carries `Vary: Origin` and the allowed origin, as other replies do.
- No reply and no log line holds the raw path. A request log line names the route template (REQ-2107).

Every other BFF reply carries `X-Content-Type-Options: nosniff` too, set by a root `onSend` hook (ADR-0032).

## Rate limits

Every route except `/health` counts against the address.

- A count lasts 60 s from the caller's first request. A restart clears it.
- The 429 holds `Retry-After`, the whole seconds to wait. For the allowed origin it also sends `Access-Control-Expose-Headers`, so a page script can read the wait.
- An IPv6 address counts by its /64 network.
- The service ignores `X-Forwarded-For`. Behind a proxy, all callers share one count (ADR-0045).

## Raw HTTP errors

Node refuses some raw HTTP before Fastify routes it (ADR-0039, REQ-1405). Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk. A `clientErrorHandler` then writes one raw reply:

- Status `400 Bad Request` with type `application/json; charset=utf-8`.
- The envelope with code `VALIDATION_ERROR` and message `The request cannot be read.`
- `X-Content-Type-Options: nosniff`, `Connection: close`, and a `Content-Length` that matches the body.

An oversized header gets this 400, not 431, since no contract lists 431. The reply and the log never hold the request bytes. A reset socket, or one that cannot take a write, gets no reply.

Node checks the `Host` header before `clientErrorHandler` runs, so the server sets `requireHostHeader` to false. An `onRequest` hook answers an HTTP/1.1 request with no `Host` with the same 400 in the envelope. The server serves an HTTP/1.0 request with no `Host`.

The raw reply carries no CORS header, since Node parsed no `Origin`.

## Stop

`SIGTERM` and `SIGINT` start a clean stop (ADR-0041, REQ-1502).

- An open request still gets its reply. The last reply on each socket carries `Connection: close`. A request that arrives on an open socket during the stop gets its normal reply too, not a 503.
- Once no request has been open for 250 ms, the service closes every remaining socket. With no request open, the HTTP server closes within 2 s.
- After 8 s, the service closes every socket, whatever it carries.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `RECEIVER_URL` | An absolute http or https URL with no user name or password | Required |
| `RECEIVER_READ_TOKEN` | 32 or more visible ASCII characters, `!` to `~`. The BFF drops outer whitespace | Required |
| `BFF_SIGN_IN_TOKEN` | 32 or more visible ASCII characters. It must differ from `RECEIVER_READ_TOKEN` | Required |
| `BFF_ALLOWED_HOSTS` | Host names split by commas, with no scheme or port. An IPv6 address needs brackets | None beyond the names above |
| `BFF_ALLOWED_ORIGIN` | One origin with no path, such as `http://localhost:5173` | None, so no CORS header |
| `PORT` | 1 to 65535 | `3400` |
| `HOST` | An IP address or a host name. Any address beyond loopback needs both TLS files | `127.0.0.1` |
| `TLS_CERT_FILE` | The path of a PEM certificate, with its chain. It needs `TLS_KEY_FILE` | Unset. The service serves HTTP |
| `TLS_KEY_FILE` | The path of its PEM key, with no passphrase. It needs `TLS_CERT_FILE` | Unset |
| `RATE_LIMIT_PER_MINUTE` | A whole number from 1 to 1000000. The most requests from one caller in a minute | `600` |
| `AUTH_FAILURES_PER_MINUTE` | A whole number from 1 to 1000000. The most wrong tokens from one address in a minute | `20` |
| `TRUSTED_PROXY_ADDRESSES` | IP addresses and CIDR ranges split by commas, and no range wider than /8. The proxies whose `X-Forwarded-For` names the caller | none (ADR-0060) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable and never echoes its value. A bad `RECEIVER_URL` gets `RECEIVER_URL must be an absolute http or https URL with no user part.` (ADR-0037, REQ-1304). The BFF keeps a valid URL as given, path and port included. `src/settings.ts` exports `loadSettings`.

Any other `HOST` form gives `HOST must be an IP address or a host name.` A listen fault prints only its call and code, such as `getaddrinfo ENOTFOUND`. The system message would show the `HOST` value (ADR-0043, REQ-1504). A read token with a space or a letter outside ASCII gives `RECEIVER_READ_TOKEN must hold visible ASCII characters only, with no space.`

## TLS

With both TLS files set, the BFF serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

`RECEIVER_URL` must use `https` unless its host is a loopback address. It carries a token on each call. The error is `RECEIVER_URL must use https unless its host is a loopback address.` A redirect from the receiver gives 502. `NODE_EXTRA_CA_CERTS` adds a private authority.

## Spans

With tracing on, the BFF sends a `{method} {route template}` server span for each request as `partner-bff`. Each receiver call makes a child client span and sends `traceparent`, so the receiver span joins the same trace. The read token never reaches a span. Each request log line gains `trace_id` and `span_id`.
