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
| 400 | `VALIDATION_ERROR` | A path with a broken percent code, or any other 4xx from Fastify. The message is "The request cannot be read." |
| 404 | `NOT_FOUND` | The route does not exist, a path part is over 100 characters, or another router error. The message is "No such route." An unknown route gets 404 before the body parser runs, so `POST /health` with a bad body gets 404 (REQ-1403) |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The log line `request failed` names the error class only |

No reply holds the raw path. Each request log line names the route template, such as `/health`. An unmatched request logs no url (REQ-1204).

Each queue body is an EventBridge event. The dispatcher accepts a body only when all of these hold:

- The body is JSON.
- `source` is `core-api`.
- `detail-type` equals `detail.type`.
- `detail` passes `validateEvent` from `api-events`.

A body that fails a check gets an error log line with its message id. The dispatcher then deletes it.

## Outputs: Svix

| Call | When |
|------|------|
| `POST /api/v1/event-type/`, then `PUT /api/v1/event-type/{name}/` on 409 | At start, for each of the 11 types |
| `GET /api/v1/app/` | Once per batch. The dispatcher reads every page, up to 1000 |
| `POST /api/v1/app/{app_id}/msg/` | One call per event per application |

Each message sets these fields.

| Field | Value |
|-------|-------|
| `eventType` | `detail.type` |
| `eventId` | `detail.id` |
| `payload` | `detail` |
| Idempotency key | `detail.id` |

## Delivery rules

- Each Svix call makes one try with a 5 s timeout. The client sets `numRetries` 0 and `requestTimeout` 5000 (ADR-0038, REQ-1402).
- The application list stops on a repeated iterator or after 1000 pages. Either fault fails the batch, as a Svix fault does (0000050 S-001).
- A 5xx reply or a timeout fails at once. SQS redelivery replaces the SDK retries, and the idempotency key stays the event id.
- A 2xx or a 409 from Svix counts as sent.
- The sender keeps at most 8 Svix calls in flight for each batch.
- An event counts as failed if any application fails. The other applications still get it.
- If the application list fails, every event in the batch counts as failed.
- A failed event keeps its queue message. SQS returns it after the visibility timeout.
- If Svix holds no application, each event counts as skipped. The dispatcher deletes its message.
- The dispatcher logs one line per batch with the counts received, sent, skipped, failed, and invalid.
- If event type registration fails 5 times, the start stops with exit code 1. Each Svix call in a try takes at most 5 s.
- If a poll throws, the loop logs one error line `poll failed, retrying`, waits 1 s, and polls again. The line holds the message of an `Error`, or the text of any other thrown value, cut to 200 characters. A value that cannot become text gives `unknown error` (REQ-1403).
- If a delete throws, the dispatcher logs `delete failed, SQS will return the message` with the same text. The rest of the batch still gets its deletes and the batch line (0000050 S-002).

## Spans

With tracing on, the dispatcher sends these spans as `webhook-dispatcher`.

| Span | Parent | Attributes |
|------|--------|------------|
| `process {event type}` consumer span for each valid event | The X-Ray header in the message's `AWSTraceHeader`. A missing or malformed header starts a new trace | `event.type`, `event.id`. Each Svix message adds a `svix message created` span event with `svix.message.id` |
| Client span for each `POST /api/v1/app/{app_id}/msg/` | The process span of its event | `http.request.method`, `http.response.status_code`, `server.address`, `server.port` |
| Client span for `GET /api/v1/app/` | None. It starts its own trace each batch | The same as the message call |
| `GET /health` server span | An incoming `traceparent`, if any | `http.request.method`, `http.route`, `http.response.status_code` |

A process span ends with error status when its event counts as failed. A router error starts no server span. Each request log line gains `trace_id` and `span_id`.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SQS_QUEUE_URL` | A queue URL | Required |
| `AWS_REGION` | An AWS region | Required |
| `SQS_ENDPOINT` | An http or https URL | Unset. Tests point it at the fake |
| `SQS_WAIT_SECONDS` | 0 to 20 | `20` |
| `SVIX_SERVER_URL` | An http or https URL | Required |
| `SVIX_AUTH_TOKEN` | A Svix token | Required |
| `PORT` | 1 to 65535 | `3100` |
| `HOST` | An address | `127.0.0.1` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start. The error names the variable and never echoes its value.
