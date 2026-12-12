# webhook-dispatcher: interface contract

The component has no OpenAPI file. It serves one route and talks to SQS and Svix.

## Inputs

| Interface | Type | Auth |
|-----------|------|------|
| `GET /health` | HTTP | none |
| SQS dispatch queue | `ReceiveMessage` long poll, up to 10 messages | AWS SDK default credential chain |

`GET /health` returns 200 with `{ "status": "ok" }`.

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
| `GET /api/v1/app/` | Once per batch. The dispatcher reads every page |
| `POST /api/v1/app/{app_id}/msg/` | One call per event per application |

Each message sets these fields.

| Field | Value |
|-------|-------|
| `eventType` | `detail.type` |
| `eventId` | `detail.id` |
| `payload` | `detail` |
| Idempotency key | `detail.id` |

## Delivery rules

- A 2xx or a 409 from Svix counts as sent.
- The sender keeps at most 8 Svix calls in flight for each batch.
- An event counts as failed if any application fails. The other applications still get it.
- If the application list fails, every event in the batch counts as failed.
- A failed event keeps its queue message. SQS returns it after the visibility timeout.
- If Svix holds no application, each event counts as skipped. The dispatcher deletes its message.
- The dispatcher logs one line per batch with the counts received, sent, skipped, failed, and invalid.
- If event type registration fails 5 times, the start stops with exit code 1.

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

A missing or bad value stops the start. The error names the variable and never echoes its value.
