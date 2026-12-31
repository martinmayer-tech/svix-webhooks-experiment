# core-api: interface contract

The contract is `../openapi.yaml`, OpenAPI 3.1. It is the source of truth (ADR-0003).

## Inputs

| Interface | Type | Auth |
|-----------|------|------|
| `GET /health` | HTTP | none |
| `GET /openapi.yaml` | HTTP | none |
| `/api/v1/products` and `/api/v1/products/{id}` | HTTP | `x-api-key` |
| `/api/v1/categories` and `/api/v1/categories/{id}` | HTTP | `x-api-key` |
| `/api/v1/customers` and `/api/v1/customers/{id}` | HTTP | `x-api-key` |
| `/api/v1/orders`, `/api/v1/orders/{id}`, and `/api/v1/orders/{id}/status` | HTTP | `x-api-key` |

## Callers

A key names its caller (ADR-0054). An operator key comes from `CORE_API_KEYS`, and a partner key from `CORE_API_PARTNER_KEYS`.

| Action | Operator key | Partner key |
|--------|--------------|-------------|
| Read products and categories | yes | yes |
| Write products and categories | yes | 403 `FORBIDDEN` |
| Read and write customers and orders | every record | the records of its partner |

- Each customer and order holds `partnerId`, the Svix application id that the portal returned as the partner id (ADR-0053).
- An operator names `partnerId` when it creates a customer. A create without it gets 400 `VALIDATION_ERROR`.
- A partner key can leave `partnerId` out. If it names another partner, the create gets 400.
- An order takes the partner of its customer. No update changes a `partnerId`.
- An id of another partner gives the same reply as an id that does not exist.
- One partner can hold at most `PARTNER_RECORD_LIMIT` customers and as many orders. The next create gets 409 `CONFLICT`.
- A list and its total count only the records that the caller can read.

## Request edges

- The contract version is 0.12.0.
- Each id accepts a UUID in either case. A route hook lowercases the path `id`, the body `categoryId`, `customerId`, and `lines[].productId`, and the query `categoryId` and `customerId` (ADR-0030).
- The hook runs after the schema check. A value that breaks `format: uuid` still gets 400 `VALIDATION_ERROR`.
- `format: uuid` takes 36 characters: hex digits in either case, and four hyphens. A `urn:uuid:` prefix, braces, or a missing hyphen gets 400 in a path, a query, or a body (ADR-0043, REQ-1501).
- Replies and events carry the stored lowercase id.
- `limit` and `offset` accept decimal digits only. A `preValidation` hook reads the raw query text before Ajv coerces it, for GET and for HEAD. A refused HEAD gets status 400 with no body. A value such as `1e1`, `0x10`, `Infinity`, or `-1` gets 400 `VALIDATION_ERROR` with one detail for the field. The hook checks each value of a repeated key (ADR-0034).
- `Money.amount` and the `offset` query parameter take `maximum: 9007199254740991`. A larger value gets 400 `VALIDATION_ERROR` (M-004).
- An empty body with `content-type: application/json` reads as no body. A bodyless `DELETE` with that header succeeds. A route that needs a body still gets 400 `VALIDATION_ERROR`.
- A JSON body must be UTF-8 text (ADR-0040, REQ-1401). The parser accepts no `charset` parameter, `utf-8`, and `utf8`, in any case and with or without quotes.
- Any other charset, such as `iso-8859-1` or `utf-16`, gets 400 `VALIDATION_ERROR`. So does a byte run that is not valid UTF-8. The store keeps no record and the outbox gets no event.
- A request that matches no route gets 404 `NOT_FOUND` with `No such route.` before the body parser runs. A bad body on an unknown route still gets 404. If the unread body then holds a bad chunk, a raw 400 can follow on the same socket, which then closes.
- The key check runs before the 404. An unknown path under `/api/v1/` with no valid key gets 401. The `Host` check runs before both.

## Outputs: events

Each successful write enqueues one event. A refused write enqueues none. The drainer sends each event to EventBridge with `Source` `core-api`, `DetailType` equal to the event type, and `EventBusName` from `EVENT_BUS_NAME`. The event `Detail` follows the schema in `api-events` (ADR-0009, ADR-0010).

Each customer and order event holds `partnerId`, the partner of the record. No product or category event has it.

Each event takes its `occurredAt` from the record write time (ADR-0035, REQ-1301). A create uses the record's `createdAt`. An update or a status change uses its `updatedAt`. A delete reads the clock once and uses that time.

| Event type | Emitted by | `data` |
|------------|-----------|--------|
| `product.created` | `POST /api/v1/products` | The product |
| `product.updated` | `PATCH /api/v1/products/{id}` | The product |
| `product.deleted` | `DELETE /api/v1/products/{id}` | `{ id }` |
| `category.created` | `POST /api/v1/categories` | The category |
| `category.updated` | `PATCH /api/v1/categories/{id}` | The category |
| `category.deleted` | `DELETE /api/v1/categories/{id}` | `{ id }` |
| `customer.created` | `POST /api/v1/customers` | The customer |
| `customer.updated` | `PATCH /api/v1/customers/{id}` | The customer |
| `customer.deleted` | `DELETE /api/v1/customers/{id}` | `{ id }` |
| `order.created` | `POST /api/v1/orders` | The order |
| `order.status-changed` | `PATCH /api/v1/orders/{id}/status` | `{ order, previousStatus, status }` |

Delivery rules:

- A route enqueues the event after the store write and before the response. It never waits for the bus.
- The drainer takes up to 10 events from the queue head for each `PutEvents` call, with a 5 s call timeout. The queue keeps write order.
- A batch also holds at most 262,144 counted bytes. `entrySize` counts the UTF-8 bytes of `Source`, `DetailType`, and `Detail`, plus 14 for the time. The drainer closes a batch before the entry that would pass either limit. A batch always holds at least one entry (REQ-1102).
- A call that fails as a whole retries the whole batch and uses up no try. It logs `event bus call failed, events wait` at error level, with the error name and the count. An answer in which each entry fails, one with `InternalFailure`, `InternalException`, or `ThrottlingException`, counts as such a call.
- After a `ValidationException`, each event of the batch goes alone. The bad one drops after 5 tries, and the others arrive. If only some entries fail, only those entries retry. A retried entry may arrive after later entries, since EventBridge keeps no order. A consumer that needs order sorts by `occurredAt` (ADR-0035).
- Backoff starts at 200 ms and doubles. It stays at 30 s at most. An entry that the bus refuses in an answered call gets at most 5 tries. After the last try the drainer logs the event `id` and `type` at error level and drops the event.
- An event whose entry alone passes 262,144 counted bytes never joins the outbox. The outbox drops it as it arrives and makes no AWS call. It logs `event dropped, entry over 262144 bytes` at error level (ADR-0034, REQ-1202). The line holds `eventId`, `eventType`, and `size`. An entry of exactly 262,144 bytes still sends.
- `EVENT_OUTBOX_FILE` keeps each waiting event. The next start sends what a crash or a stop left, before any later event (ADR-0048).
- A disk fault fails no request. The event waits in memory, and one error line a minute names the fault. `core-api` tries the file again every 5 s.
- The outbox holds at most 10,000 events. A full outbox drops the oldest event of the owner that holds the most. Each partner is one owner, and the catalogue events count as one more.
- `app.close()` drains once more, with a 2 s limit. If events remain in the file, it logs `event outbox closed, events kept in the file` with the `kept` count. If the file has a fault, it logs `event outbox closed with events left` at error level with the `dropped` count. The count holds the queued events and the batch whose call `close()` aborts (REQ-1301).
- Delivery is at least once. A consumer drops a repeat by `Detail.id`.
- The log holds one line for each batch with the count sent and failed. It never holds an event body.
- With tracing on, each event gets a publish span when the route enqueues it. Its X-Ray header rides on the entry as `TraceHeader`, and every try sends the same header (ADR-0027). With tracing off, the entry has no `TraceHeader`.

## TLS

With both TLS files set, the API serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

`EVENTBRIDGE_ENDPOINT` must use `https` unless its host is a loopback address. The error is `EVENTBRIDGE_ENDPOINT must use https unless its host is a loopback address.`

## Spans

With tracing on, `core-api` sends these spans as `core-api`.

| Span | Attributes |
|------|------------|
| `{method} {route template}` server span for each request | `http.request.method`, `http.route`, `http.response.status_code` |
| `publish {event type}` producer span for each event, under the request span | `event.type`, `event.id` |

The publish span ends when `PutEvents` accepts the entry. It ends with error status when the drainer drops the event, the outbox drops it, or `close()` leaves it unsent. Each request log line gains `trace_id` and `span_id`.

## Errors

Every error body is `{ "error": { "code", "message", "details" } }`. `details` appears when a request breaks the contract or names a missing reference. Each entry names the field at fault. The codes are:

- `VALIDATION_ERROR` (400), or 422 for an order total above `Number.MAX_SAFE_INTEGER`. A body over the 1 MiB limit also gets 400. So does a body with a missing or unknown content type. The message is "The request cannot be read." The framework raises 413 or 415 there, and the handler maps both to 400 (ADR-0030). A path with a broken percent code, or a path part over 100 characters, also gets this 400.
- `UNAUTHORIZED` (401).
- `FORBIDDEN` (403): a partner key tried to write a product or a category.
- `NOT_FOUND` (404).
- `CONFLICT` (409): a duplicate slug or email, a delete that orphans data (ADR-0008), or a create past the record limit of the partner.
- `INVALID_STATUS_TRANSITION` (409): an order status move that ADR-0007 forbids.
- `REFERENCE_NOT_FOUND` (422): a body names a missing category, customer, or product.
- `CURRENCY_MISMATCH` (422): order lines in more than one currency.
- `RATE_LIMITED` (429): an address sent over 600 requests in a minute, an API key did, or an address sent 20 wrong keys. See Rate limits.
- `BAD_REQUEST` (any other 4xx that Fastify raises).
- `INTERNAL_ERROR` (500).

The validator does not coerce a body: `{"name": 123}` returns 400 `VALIDATION_ERROR`. It does coerce query and path values to the contract types, so `limit=2` reads as the number 2.

## Rate limits

Every route except `/health` counts against the address. A route that needs a key then checks the count of wrong keys, before it judges the key. A call with no key gets 401 and does not count. A right key counts against its own limit.

- A count lasts 60 s from the caller's first request. A restart clears it.
- The 429 holds `Retry-After`, the whole seconds to wait.
- An IPv6 address counts by its /64 network.
- The service ignores `X-Forwarded-For`. Behind a proxy, all callers share one count (ADR-0045).

## Raw HTTP errors

Node refuses some raw HTTP before Fastify routes it (ADR-0039, ADR-0043, REQ-1503). Examples are a bad request line, a bad header byte, an oversized header, and a bad chunk. A `clientErrorHandler` then writes one raw reply:

- Status `400 Bad Request` with type `application/json; charset=utf-8`.
- The envelope with code `VALIDATION_ERROR` and message `The request cannot be read.`
- `X-Content-Type-Options: nosniff`, `Connection: close`, and a `Content-Length` that matches the body.

An oversized header gets this 400, not 431, since no contract lists 431. The reply and the log never hold the request bytes. A reset socket, or one that cannot take a write, gets no reply.

The server sets `requireHostHeader` to false, and an `onRequest` hook answers an HTTP/1.1 request with no `Host` with the same 400. The server serves an HTTP/1.0 request with no `Host`.

The `Host` check runs before the key check, so a request with no `Host` and no key gets this 400.

## Stop

`SIGTERM` and `SIGINT` start a clean stop (ADR-0041, REQ-1502).

- An open request still gets its reply. The last reply on each socket carries `Connection: close`. A request that arrives on an open socket during the stop gets its normal reply too, not a 503.
- Once no request has been open for 250 ms, the service closes every remaining socket. With no request open, the HTTP server closes within 2 s.
- After 8 s, the service closes every socket, whatever it carries.

The outbox then drains once more, with its own 2 s limit. So a stop with events left takes longer.

## Configuration

| Variable | Required | Meaning |
|----------|----------|---------|
| `CORE_API_KEYS` | yes | Comma-separated operator keys. Start-up fails without one. |
| `CORE_API_PARTNER_KEYS` | no | Comma-separated `{partnerId}:{key}` entries. A key takes 16 or more visible ASCII characters, with no comma or semicolon. A partner can have several keys. A bad entry, or a key that two callers share, stops the start. |
| `PARTNER_RECORD_LIMIT` | no | The most customers, and the most orders, that one partner can hold, from 1 to 1000000. The default is 10000. |
| `PORT` | no | Listen port, a whole number from 1 to 65535. An unset or empty value means 3000. |
| `HOST` | no | Listen address, an IP address or a host name. An unset or empty value means `127.0.0.1`. Any address beyond loopback needs both TLS files. |
| `TLS_CERT_FILE` | with `TLS_KEY_FILE` | The path of a PEM certificate, with its chain. |
| `TLS_KEY_FILE` | with `TLS_CERT_FILE` | The path of its PEM key, with no passphrase. |
| `RATE_LIMIT_PER_MINUTE` | no | The most requests from one caller in a minute, from 1 to 1000000. The default is 600. |
| `AUTH_FAILURES_PER_MINUTE` | no | The most wrong credentials from one address in a minute, from 1 to 1000000. The default is 20. |
| `TRUSTED_PROXY_ADDRESSES` | no | IP addresses and CIDR ranges split by commas, and no range wider than /8. The proxies whose `X-Forwarded-For` names the caller. The default trusts none (ADR-0060). |
| `EVENTS_PUBLISHER` | no | `none` or `eventbridge`. The default is `none`, which discards every event and builds no AWS client. |
| `EVENT_BUS_NAME` | with `eventbridge` | The EventBridge bus that receives the events. |
| `EVENT_OUTBOX_FILE` | with `eventbridge` | The file that keeps each event until the bus accepts it. Its folder must exist, be local, and have a path under 80 bytes. |
| `EVENT_OUTBOX_GUARD_FOLDER` | no | A local folder for the guard socket, with a path under 80 bytes. The folder of the file can then sit on a shared disk. Unset keeps the socket beside the file (ADR-0062). |
| `AWS_REGION` | with `eventbridge` | The AWS region of the bus. |
| `EVENTBRIDGE_ENDPOINT` | no | An `http` or `https` URL that replaces the SDK endpoint. The tests point it at the local fake. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no | The OTLP/HTTP collector URL, such as `http://127.0.0.1:4318`. Unset means tracing off. |
| `OTEL_SDK_DISABLED` | no | `true` turns tracing off even with an endpoint. The default is `false`. |
| `OTEL_BSP_SCHEDULE_DELAY` | no | The span batch delay, 1 to 60000 ms. The default is 500. |

A bad publisher setting stops the start with exit code 1 and one line that names the variable. These values are bad:

- An unknown `EVENTS_PUBLISHER`. The message is `EVENTS_PUBLISHER must be none or eventbridge.` and never holds the value (REQ-1504).
- A missing `EVENT_BUS_NAME`, `AWS_REGION`, or `EVENT_OUTBOX_FILE`.
- An `EVENT_OUTBOX_FILE` that `core-api` cannot write, or that another `core-api` process uses.
- An `EVENT_OUTBOX_GUARD_FOLDER` that is missing, that `core-api` cannot write, or whose path is too long.
- An `EVENT_BUS_NAME` that is not a bus name or an ARN.
- An `EVENTBRIDGE_ENDPOINT` that isn't an `http` or `https` URL.

A bad `PORT` stops the start with exit code 1 and the line `PORT must be a whole number from 1 to 65535.` (ADR-0040). A `HOST` of any other form gives `HOST must be an IP address or a host name.` Neither line echoes the value.

A build or listen fault, such as a port in use, stops the start with exit code 1. It prints one line that begins `core-api failed to start:` and no stack trace. A system fault gives only its call and code, such as `listen EADDRINUSE` or `getaddrinfo ENOTFOUND`, so the line never holds the `HOST` value (0000050 S-003).

A bad `OTEL_` value also stops the start with exit code 1 and names the variable. The `tracing` package checks those three values (ADR-0026).

The start log names the publisher. For `eventbridge`, it also names the bus and region.

AWS credentials come from the SDK default chain. `core-api` has no credential setting.

## Required IAM action

With `eventbridge`, the identity that runs `core-api` needs `events:PutEvents` on the bus.
