# partner-receiver: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3300.

## Operations

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `receiveWebhook` | `POST /webhooks` | Svix | 204 for a new or repeat message. 400, 401, or 413 on a failed check |
| `listEvents` | `GET /v1/events` | `partner-bff` | 200 with `data`, `nextCursor`, and `stats` |
| `getEvent` | `GET /v1/events/{id}` | `partner-bff` | 200 with one stored event, 400 for a bad URL, or 404 |

`POST /webhooks` has no version prefix, because Svix calls the registered URL.

## Delivery checks

The receiver runs the checks in this order (ADR-0022, ADR-0031, ADR-0037):

1. A body over 256 KiB gets 413 before any check runs.
2. The endpoint auth header. `RECEIVER_AUTH_TYPE` picks the header.
3. The Svix signature over the raw body, with `svix-id`, `svix-timestamp`, and `svix-signature`. The SDK refuses a timestamp more than 5 minutes off.
4. The `svix-timestamp` pattern `^[0-9]{1,12}$`. A signed timestamp outside it, such as a leading `+`, trailing letters, or a decimal part, gets 400 `VALIDATION_ERROR` with a `svix-timestamp` detail. The store records nothing (REQ-1303).
5. The `svix-id` pattern `^[A-Za-z0-9_-]{1,128}$`. An id outside it gets 400 `VALIDATION_ERROR` with a `svix-id` detail. The store and the repeat set record nothing (REQ-1104).
6. The repeat check. A `svix-id` already in the store gets 204 and changes nothing.
7. The `api-events` schema check. A break gets 400 with the failing paths in `details`.

A failed auth or signature check gets 401 with code `UNAUTHORIZED` and one fixed message. The reply never says which check failed. A missing `svix-` header also gets 401. An unsigned delivery gets 401, whatever its timestamp. No reply or log line holds the raw timestamp or id.

| `RECEIVER_AUTH_TYPE` | Header the receiver checks |
|----------------------|----------------------------|
| `none` | none |
| `bearer` | `Authorization: Bearer {RECEIVER_AUTH_TOKEN}` |
| `apiKey` | `{RECEIVER_API_KEY_HEADER}: {RECEIVER_API_KEY}` |
| `basic` | `Authorization: Basic {base64(username:password)}` |

The receiver compares SHA-256 digests with `timingSafeEqual`. The Bearer and Basic scheme words match in any letter case (RFC 9110).

Deliveries carry no order. Events that `core-api` sends close together can arrive in either order, because the dispatcher keeps several Svix calls in flight. Sort by `occurredAt` where order matters (ADR-0035). An event that Svix could not deliver, such as during a receiver outage, arrives on a later Svix retry. That can take minutes.

## Read API

Both read routes need `Authorization: Bearer {RECEIVER_READ_TOKEN}`. A delivery auth value gets 401 on them.

- `limit` takes 1 to 100. The default is 20.
- `cursor` takes a `nextCursor` value from a previous page, at most 200 characters. Any other value gets 400.
- `eventType` takes one of the 11 event types.
- `nextCursor` is `null` on the last page.
- `stats` holds `total` and `byEventType` over the whole store, whatever the filter (ADR-0021).
- `GET /v1/events/{id}` takes the `svix-id`. An unknown id, or an id outside `^[A-Za-z0-9_-]{1,128}$`, gets 404. The route checks the pattern before the store read. A path id up to 1024 characters reaches that check.

A stored event holds `id`, `eventId`, `eventType`, `occurredAt`, `receivedAt`, and `data`. See [data-contract.md](data-contract.md).

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. `details` lists `field` and `message` pairs.

| Status | Code | When |
|--------|------|------|
| 400 | `VALIDATION_ERROR` | A schema break, a body that is not JSON, a `svix-timestamp` or `svix-id` outside its pattern, or a bad list query. `details` names each field. A path with a broken percent code also gets 400 |
| 401 | `UNAUTHORIZED` | An auth, signature, or read token check failed. The reply carries one fixed message |
| 400 | `VALIDATION_ERROR` | Raw HTTP that Node refuses, or an HTTP/1.1 request with no `Host`. The message is "The request cannot be read." See Raw HTTP errors (ADR-0039, REQ-1405) |
| 404 | `NOT_FOUND` | No stored event has the id, the route does not exist, or a path part is over 1024 characters. An unknown route gets 404 before the body parser, whatever its body (ADR-0043, REQ-1503). If the unread body then holds a bad chunk, a raw 400 can follow on the same socket, which then closes. |
| 413 | `PAYLOAD_TOO_LARGE` | The body is over 256 KiB |
| 429 | `RATE_LIMITED` | An address sent 20 wrong read tokens in a minute. Read routes only. See Rate limits |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The reply carries one fixed message |

## Router errors

Fastify's router refuses some paths before any route or hook runs. So these replies also come before any check runs (ADR-0032, REQ-1204):

- A path with a broken percent code gets 400 `VALIDATION_ERROR` "The request cannot be read.".
- A path part over 1024 characters gets 404 `NOT_FOUND` "The route does not exist.". Fastify raises 414 there, and the receiver maps it to 404.
- Any other router error gets 500 `INTERNAL_ERROR`. The log line names the error code only.
- Each of these replies carries `X-Content-Type-Options: nosniff`.
- No reply holds the raw path. The request log line names a refused path as `(router error)`.

Every other receiver reply carries `X-Content-Type-Options: nosniff` too, set by a root `onSend` hook (ADR-0032).

## Rate limits

The two read routes check the count of wrong read tokens before they judge the token. A call with no read token gets 401 and does not count. `POST /webhooks` has no limit. Svix sends for every partner from one address, so another partner could cause failures there and block real events.

- A count lasts 60 s from the caller's first request. A restart clears it.
- The 429 holds `Retry-After`, the whole seconds to wait.
- An IPv6 address counts by its /64 network.
- The service ignores `X-Forwarded-For`. Behind a proxy, all callers share one count (ADR-0045).

## Raw HTTP errors

Node refuses some raw HTTP before Fastify routes it (ADR-0039, REQ-1405). Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk. A `clientErrorHandler` then writes one raw reply:

- Status `400 Bad Request` with type `application/json; charset=utf-8`.
- The envelope with code `VALIDATION_ERROR` and message `The request cannot be read.`
- `X-Content-Type-Options: nosniff`, `Connection: close`, and a `Content-Length` that matches the body.

An oversized header gets this 400, not 431, since no contract lists 431. The reply and the log never hold the request bytes. A reset socket, or one that cannot take a write, gets no reply.

Node checks the `Host` header before `clientErrorHandler` runs, so the server sets `requireHostHeader` to false. An `onRequest` hook answers an HTTP/1.1 request with no `Host` with the same 400 in the envelope. The server serves an HTTP/1.0 request with no `Host`.

## Stop

`SIGTERM` and `SIGINT` start a clean stop (ADR-0041, REQ-1502).

- An open request still gets its reply. The last reply on each socket carries `Connection: close`. A request that arrives on an open socket during the stop gets its normal reply too, not a 503.
- Once no request has been open for 250 ms, the service closes every remaining socket. With no request open, the HTTP server closes within 2 s.
- After 8 s, the service closes every socket, whatever it carries.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `RECEIVER_SIGNING_SECRET` | `whsec_` followed by a base64 key of at least 24 bytes | Required |
| `RECEIVER_AUTH_TYPE` | `none`, `bearer`, `apiKey`, or `basic` | Required |
| `RECEIVER_AUTH_TOKEN` | The Bearer token, in visible ASCII characters `!` to `~` | Required for `bearer` |
| `RECEIVER_API_KEY_HEADER` | A header name of letters, digits, and hyphens | `X-API-Key` |
| `RECEIVER_API_KEY` | The key, in visible ASCII characters. It may hold inner spaces and tabs, but none at either end | Required for `apiKey` |
| `RECEIVER_BASIC_USERNAME` | The user name, with no colon. Any other character is valid | Required for `basic` |
| `RECEIVER_BASIC_PASSWORD` | The password. Any character is valid | Required for `basic` |
| `RECEIVER_READ_TOKEN` | 32 or more visible ASCII characters, `!` to `~` | Required |
| `RECEIVER_MAX_EVENTS` | 1 to 100000 | `1000` |
| `PORT` | 1 to 65535 | `3300` |
| `HOST` | An IP address or a host name. Any address beyond loopback needs both TLS files | `127.0.0.1` |
| `TLS_CERT_FILE` | The path of a PEM certificate, with its chain. It needs `TLS_KEY_FILE` | Unset. The service serves HTTP |
| `TLS_KEY_FILE` | The path of its PEM key, with no passphrase. It needs `TLS_CERT_FILE` | Unset |
| `AUTH_FAILURES_PER_MINUTE` | A whole number from 1 to 1000000. The most wrong credentials from one address in a minute | `20` |
| `TRUSTED_PROXY_ADDRESSES` | IP addresses and CIDR ranges split by commas, and no range wider than /8. The proxies whose `X-Forwarded-For` names the caller | none (ADR-0060) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable and never echoes its value. The receiver checks an auth value only when `RECEIVER_AUTH_TYPE` uses it (ADR-0043, REQ-1504). These messages cover the characters:

- `RECEIVER_READ_TOKEN` and `RECEIVER_AUTH_TOKEN`: `{NAME} must hold visible ASCII characters only, with no space.`
- `RECEIVER_API_KEY`: `RECEIVER_API_KEY must hold visible ASCII characters only, with no space at either end.`
- `RECEIVER_BASIC_USERNAME`: `RECEIVER_BASIC_USERNAME must hold no colon.`

Any other `HOST` form gives `HOST must be an IP address or a host name.` A listen fault prints only its call and code, such as `getaddrinfo ENOTFOUND`. The system message would show the `HOST` value (ADR-0043, REQ-1504).

At start, the receiver builds the SDK `Webhook` from `RECEIVER_SIGNING_SECRET`, which decodes the base64 body. A body the SDK refuses stops the start with the fixed message `RECEIVER_SIGNING_SECRET must be whsec_ followed by a base64 key.` A key shorter than 24 bytes gets the same message (S-007). The SDK message never reaches the error (ADR-0037, REQ-1303). `src/settings.ts` exports `loadSettings`.

## TLS

With both TLS files set, the receiver serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

## Spans

With tracing on, the receiver sends a `{method} {route template}` server span for each request as `partner-receiver`. A BFF call carries `traceparent`, so its span joins the BFF trace. A Svix delivery carries no trace header, so its span starts a new trace (ADR-0027).

A stored delivery adds `event.id`, `event.type`, and `svix.message.id` to the `POST /webhooks` span. The receiver sets them only after the signature, auth, and schema checks pass. Each request log line gains `trace_id` and `span_id`.
