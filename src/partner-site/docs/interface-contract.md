# partner-site: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3500.

## Operations

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `getPage` | `GET /` | a browser | 200 with the page from `public/index.html` and the page policy |
| `getScript` | `GET /app.js` | a browser | 200 with the script from `public/app.js` and the page policy |
| `getConfig` | `GET /config.json` | the page | 200 `{ "bffUrl", "eventTypes" }` |

Every route is a `GET` with no auth. The site serves a page and no versioned API, so no path has a version prefix.

## Site config

`bffUrl` is the origin of `SITE_BFF_URL`. `eventTypes` holds the 11 `EVENT_TYPES` from `api-events`, in their order.

## Page policy

`/` and `/app.js` carry this `Content-Security-Policy`. `{bff-origin}` is the origin of `SITE_BFF_URL`.

```text
default-src 'self'; connect-src 'self' {bff-origin}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
```

Every reply carries `x-content-type-options: nosniff`, an unknown route included.

## BFF calls from the page

Before sign-in the page calls nothing. After it, the page reads `/config.json`, then calls the BFF at `bffUrl`. Each BFF call sends the sign-in token as `Authorization: Bearer`, with `credentials: 'omit'` and `cache: 'no-store'` (ADR-0046).

| Page action | BFF call |
|-------------|----------|
| **Sign in** and **Refresh** | `GET /v1/summary` and `GET /v1/webhooks?limit=20` with the selected `eventType` |
| Filter change | `GET /v1/webhooks?limit=20` with the selected `eventType` |
| **Older page** | `GET /v1/webhooks?limit=20` with the selected `eventType` and the `nextCursor` as `cursor` |
| **Open** on a row | `GET /v1/webhooks/{id}` |

The BFF contract is `src/partner-bff/openapi.yaml`. A reply other than 200, a network fault, or a body that is not JSON shows the error state. So does a reply that has not ended after 10 s, its body included. The same limit covers `/config.json` (REQ-1507).

**Refresh** also reads `/config.json` again if no load of it has succeeded. A click during a config load starts no second load.

The page handles the summary reply and the list reply apart. Each reply, success or failure, counts only while its request is the latest of its kind. The page drops a late summary, list, or detail reply (REQ-1404). A failed summary or detail call also changes nothing once a newer list request has started. A failure of a current request still shows the error state (REQ-1507).

## Page states

| State | Text |
|-------|------|
| Signed out | The sign-in form alone. **Sign out** shows `Signed out.` and drops the token, the data, the type filter, and the reply of every open request |
| Wrong token | `The sign-in token is not right.` A 401 on any call signs the page out |
| Too many tries | `Too many tries. Wait {n} seconds, then refresh.` The wait comes from `Retry-After` |
| Loading | `Loading webhooks.` |
| Empty | `No webhooks yet.` |
| Error | `The webhook service is not reachable.` The page clears the rows, the summary, and the detail. It hides **Older page**. It drops the reply of every request still open, so no late reply fills the page or opens the detail (REQ-1404) |

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message" } }`.

| Status | Code | When |
|--------|------|------|
| 404 | `NOT_FOUND` | The route does not exist, or the framework raised a 4xx error, such as for a malformed or empty JSON body or a path with a broken percent code. The message is "The route does not exist." (REQ-1105) |
| 400 | `VALIDATION_ERROR` | Raw HTTP that Node refuses, or an HTTP/1.1 request with no `Host`. The message is "The request cannot be read." See Raw HTTP errors (ADR-0039) |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The reply carries one fixed message |

The site answers 400 only for raw HTTP errors and a missing `Host`. A framework 4xx error gets 404 and logs no line at error level. Any other fault logs one error line that names the error type only.

Each request logs one line with the method, the route, and the status code only.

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

## TLS

With both TLS files set, the site serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

`SITE_BFF_URL` must use `https` unless its host is a loopback address. The page sends the sign-in token there. The error is `SITE_BFF_URL must use https unless its host is a loopback address.`

## Spans

With tracing on, the site sends a `{method} {route template}` server span for each request as `partner-site`. The span carries the method, the route, and the status code only. The page in the browser makes no span.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SITE_BFF_URL` | An `http` or `https` URL with no path, query, fragment, or credentials | Required |
| `PORT` | 1 to 65535 | `3500` |
| `HOST` | An IP address or a host name. Any address beyond loopback needs both TLS files | `127.0.0.1` |
| `TLS_CERT_FILE` | The path of a PEM certificate, with its chain. It needs `TLS_KEY_FILE` | Unset. The service serves HTTP |
| `TLS_KEY_FILE` | The path of its PEM key, with no passphrase. It needs `TLS_CERT_FILE` | Unset |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable. `src/settings.ts` exports `loadSettings`.

Any other `HOST` form gives `HOST must be an IP address or a host name.` A listen fault prints only its call and code, such as `getaddrinfo ENOTFOUND`. The system message would show the `HOST` value (ADR-0043, REQ-1504).
