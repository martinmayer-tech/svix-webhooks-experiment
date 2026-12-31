# webhook-dispatcher: interface contract

The component has no OpenAPI file. It serves one route and talks to SQS and Svix.

## Inputs

| Interface | Type | Auth |
|-----------|------|------|
| `GET /health` | HTTP | none |
| SQS dispatch queue | `ReceiveMessage` long poll, up to 10 messages, with `MessageSystemAttributeNames: ['AWSTraceHeader']` | AWS SDK default credential chain |

`GET /health` returns 200 with `{ "status": "ok" }`. Every HTTP reply carries `X-Content-Type-Options: nosniff`.

## HTTP errors

Errors use the `core-api` envelope: `{ "error": { "code", "message" } }` (ADR-0032).

| Status | Code | When |
|--------|------|------|
| 400 | `VALIDATION_ERROR` | Raw HTTP that Node refuses, or an HTTP/1.1 request with no `Host`. See Raw HTTP errors. Also a path with a broken percent code, or any other 4xx from Fastify. The message is "The request cannot be read." |
| 404 | `NOT_FOUND` | The route does not exist, a path part is over 100 characters, or another router error. The message is "No such route." An unknown route gets 404 before the body parser runs, so `POST /health` with a bad body gets 404 (REQ-1403). If the unread body then holds a bad chunk, a raw 400 can follow on the same socket, which then closes. |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The log line `request failed` names the error class only |

No reply holds the raw path. Each request log line names the route template, such as `/health`. An unmatched request logs no url (REQ-1204).

## Raw HTTP errors

Node refuses some raw HTTP before Fastify routes it (ADR-0039, ADR-0043, REQ-1503). Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk. A `clientErrorHandler` then writes one raw reply:

- Status `400 Bad Request` with type `application/json; charset=utf-8`.
- The envelope with code `VALIDATION_ERROR` and message `The request cannot be read.`
- `X-Content-Type-Options: nosniff`, `Connection: close`, and a `Content-Length` that matches the body.

An oversized header gets this 400, not 431, since no contract lists 431. The reply and the log never hold the request bytes. A reset socket, or one that cannot take a write, gets no reply.

The server sets `requireHostHeader` to false, and an `onRequest` hook answers an HTTP/1.1 request with no `Host` with the same 400. The server serves an HTTP/1.0 request with no `Host`.

## Queue message checks

Each queue body is an EventBridge event. The dispatcher accepts a body only when all of these hold:

- The body is JSON.
- `source` is `core-api`.
- `detail-type` equals `detail.type`.
- `detail` passes `validateEvent` from `api-events`.

A body that fails a check gets an error log line with its message id. Its message stays on the queue until SQS moves it to the dead-letter queue (ADR-0068).

## Outputs: Svix

| Call | When |
|------|------|
| `POST /api/v1/event-type/`, then `PUT /api/v1/event-type/{name}/` on 409 | At start, for each of the 11 types |
| `GET /api/v1/app/` | Once per batch. The dispatcher reads every page, up to 1000 |
| `POST /api/v1/app/{app_id}/msg/` | One call for an owned event. One call per application for a catalogue event |
| `GET /api/v1/app/{app_id}/endpoint/` | After a 409 |
| `GET /api/v1/app/{app_id}/msg/{event_id}/endpoint/` | After a 409, when an endpoint takes the event |
| `GET /api/v1/app/{app_id}/msg/{event_id}/` | After a 409, when an endpoint has no good try |
| `POST /api/v1/app/{app_id}/msg/{event_id}/endpoint/{endpoint_id}/resend/` | For each endpoint that Svix forgot |

Each message sets these fields.

| Field | Value |
|-------|-------|
| `eventType` | `detail.type` |
| `eventId` | `detail.id` |
| `payload` | `detail` |

## Delivery rules

- Each Svix call makes one try with a 5 s timeout. The client sets `numRetries` 0 and `requestTimeout` 5000 (ADR-0038, REQ-1402).
- The application list stops on a repeated iterator or after 1000 pages. Either fault fails the batch, as a Svix fault does (0000050 S-001).
- A 5xx reply or a timeout fails at once. SQS redelivery replaces the SDK retries.
- A 2xx from Svix counts as sent.
- A 409 means that Svix holds the message, not that it sent it. The dispatcher then checks each endpoint that is on, is older than the message, and takes the type (ADR-0068):
  - A success, a coming try, or a last failed try needs nothing.
  - No try after a minute, or a next try over 5 minutes late, leads to a resend. Each endpoint gets one resend of an event in 30 minutes.
  - No try within the first minute counts as failed, so SQS returns the event later.
- A resend adds one line with the event id, its type, and the number of endpoints in `resent`.
- The sender keeps at most `SVIX_MAX_IN_FLIGHT` Svix calls in flight, 32 by default (ADR-0049).
- A customer or order event goes only to the application whose id equals its `partnerId` (ADR-0053).
- A product or category event goes to every application.
- If no application has that `partnerId`, the event counts as failed. The dispatcher logs `no application for the partner, message kept for retry` at error level, with the event id and type.
- An event counts as failed if any application fails. The other applications still get it.
- If the application list fails, every event in the batch counts as failed.
- A failed event keeps its queue message. SQS returns it after the visibility timeout, and moves it to the dead-letter queue after its last try.
- If Svix holds no application, each event counts as skipped. The dispatcher deletes its message.
- The dispatcher logs one line per batch with the counts received, sent, skipped, failed, and invalid. An invalid event counts as failed too.
- If event type registration fails 5 times, the start stops with exit code 1. Each Svix call in a try takes at most 5 s.
- If a poll throws, the loop logs one error line `poll failed, retrying`, waits 1 s, and polls again. The line holds the message of an `Error`, or the text of any other thrown value, cut to 200 characters. A value that cannot become text gives `unknown error` (REQ-1403).
- A receive may take `SQS_WAIT_SECONDS` plus 5 s, and a delete may take 5 s. The SDK keeps its 3 tries inside that limit. A receive over it logs the `poll failed` line with `The SQS receive call ran past its time limit.` (ADR-0041, REQ-1502).
- Delivery keeps no order. Events sent close together can reach a partner out of order, because the sender keeps several Svix calls in flight. A partner that needs order sorts by `occurredAt` (ADR-0035).
- If a delete throws or runs over its limit, the dispatcher logs `delete failed, SQS will return the message` with the same text. The rest of the batch still gets its deletes and the batch line (0000050 S-002).

## Stop

`SIGTERM` and `SIGINT` start a clean stop (ADR-0041, REQ-1502).

- An open request still gets its reply. The last reply on each socket carries `Connection: close`. A request that arrives on an open socket during the stop gets its normal reply too, not a 503.
- Once no request has been open for 250 ms, the service closes every remaining socket. With no request open, the HTTP server closes within 2 s.
- After 8 s, the service closes every socket, whatever it carries.

The consumer and the HTTP server stop together, so their waits never add up:

- A stop aborts an open receive and the 1 s wait after a failed poll. Neither logs an error.
- A stop never aborts a batch that `receive` has returned. The batch keeps its sends and deletes.
- With a hung SQS, each delete of that batch waits 5 s. Ten deletes can hold the stop for up to 50 s. A hung Svix adds the time of its own calls.

## TLS

With both TLS files set, the dispatcher serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

`SVIX_SERVER_URL`, `SQS_QUEUE_URL`, and `SQS_ENDPOINT` must use `https` unless the host is a loopback address. The calls carry a credential or an event. The error is `{NAME} must use https unless its host is a loopback address.` A redirect from Svix fails the call. `NODE_EXTRA_CA_CERTS` adds a private authority.

## Spans

With tracing on, the dispatcher sends these spans as `webhook-dispatcher`.

| Span | Parent | Attributes |
|------|--------|------------|
| `process {event type}` consumer span for each valid event | The X-Ray header in the message's `AWSTraceHeader`. A missing or malformed header starts a new trace | `event.type`, `event.id`. Each Svix message adds a `svix message created` span event with `svix.message.id` |
| Client span for each `POST /api/v1/app/{app_id}/msg/` | The process span of its event | `http.request.method`, `http.response.status_code`, `server.address`, `server.port` |
| Client span for `GET /api/v1/app/` | None. It starts its own trace each batch | The same as the message call |
| `GET /health` server span | The `traceparent` of a caller on the same host, if any (ADR-0064) | `http.request.method`, `http.route`, `http.response.status_code` |

A process span ends with error status when its event counts as failed. A router error starts no server span. Each request log line gains `trace_id` and `span_id`.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SQS_QUEUE_URL` | A queue URL. The SDK calls its origin when `SQS_ENDPOINT` is unset | Required |
| `AWS_REGION` | An AWS region | Required |
| `SQS_ENDPOINT` | An http or https URL | Unset. Tests point it at the fake |
| `SQS_WAIT_SECONDS` | 0 to 20 | `20` |
| `SVIX_SERVER_URL` | An http or https URL with no user part, query, or fragment. A path or a final slash is valid | Required |
| `SVIX_AUTH_TOKEN` | A Svix token of visible ASCII characters, `!` to `~`. The dispatcher drops outer whitespace | Required |
| `SVIX_MAX_IN_FLIGHT` | 1 to 256. The Svix calls open at once | `32` |
| `PORT` | 1 to 65535 | `3100` |
| `HOST` | An IP address or a host name. Any address beyond loopback needs both TLS files | `127.0.0.1` |
| `TLS_CERT_FILE` | The path of a PEM certificate, with its chain. It needs `TLS_KEY_FILE` | Unset. The service serves HTTP |
| `TLS_KEY_FILE` | The path of its PEM key, with no passphrase. It needs `TLS_CERT_FILE` | Unset |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start. The error names the variable and never echoes its value.

Any other `HOST` form gives `HOST must be an IP address or a host name.` A listen fault prints only its call and code, such as `getaddrinfo ENOTFOUND`. The system message would show the `HOST` value (ADR-0043, REQ-1504). A bad `SVIX_SERVER_URL` gives `SVIX_SERVER_URL must be an absolute http or https URL with no user part, query, or fragment.` An empty `?` or `#` counts too. A bad token gives `SVIX_AUTH_TOKEN must hold visible ASCII characters only, with no space.`
