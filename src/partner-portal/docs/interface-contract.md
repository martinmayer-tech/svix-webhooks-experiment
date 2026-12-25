# partner-portal: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3200.

## Operations

The contract holds 12 operations. The service also serves the page at `GET /` and its script at `GET /app.js`.

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `createPartner` | `POST /v1/partners` | operator | 201 with `id`, `name`, `createdAt`, and `token` |
| `listPartners` | `GET /v1/partners` | operator | 200 with `data`. Items hold no token or hash |
| `reissuePartnerToken` | `POST /v1/partners/{partnerId}/token` | operator | 200 with a new token. The old token gets 401 |
| `listEventTypes` | `GET /v1/event-types` | partner | 200 with the 11 type names. 502 when Svix fails |
| `createEndpoint` | `POST /v1/endpoints` | partner | 201 with the endpoint view |
| `listEndpoints` | `GET /v1/endpoints` | partner | 200 with `data` |
| `getEndpoint` | `GET /v1/endpoints/{endpointId}` | partner | 200 with the endpoint view |
| `deleteEndpoint` | `DELETE /v1/endpoints/{endpointId}` | partner | 204 |
| `replaceEndpointAuth` | `PUT /v1/endpoints/{endpointId}/auth` | partner | 200 with the endpoint view |
| `getEndpointSecret` | `GET /v1/endpoints/{endpointId}/secret` | partner | 200 with `{ "key": "whsec_..." }` |

The page and the script need no token. Both send `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` and `X-Content-Type-Options: nosniff`.

## Auth

Every `/v1/` route needs `Authorization: Bearer {token}`. The Bearer scheme word matches in any letter case (RFC 9110).

- Operator routes take the value of `PORTAL_OPERATOR_TOKEN`.
- Partner routes take a partner token of the form `pp.{partnerId}.{secret}`.
- A partner token on an operator route gets 401. The operator token on a partner route gets 401.
- The portal compares tokens and SHA-256 digests with `timingSafeEqual`.
- A partner route reads and writes only inside the partner's own Svix application.
- An endpoint id from another application gets 404, the same as an unknown id.

`/health`, `/openapi.yaml`, `/`, and `/app.js` need no token.

## Endpoint auth options

`auth.type` takes one of these values.

| Type | Body fields | Svix header |
|------|-------------|-------------|
| `none` | none | none |
| `bearer` | `token` | `Authorization: Bearer {token}` |
| `apiKey` | `key`, optional `headerName` (default `X-API-Key`) | `{headerName}: {key}` |
| `basic` | `username`, `password` | `Authorization: Basic {base64(username:password)}` |

A `PUT .../auth` call replaces the headers. A switch to `none` clears them.

## Endpoint view

Each endpoint reply holds `id`, `url`, `description`, `eventTypes`, `auth`, and `createdAt`. An empty `eventTypes` means every type. `auth` holds `type`, plus `headerName` for `apiKey` and `username` for `basic`. No reply holds a token, key, or password.

## Validation

- `url` is absolute and holds at most 2048 characters, both as sent and after parsing. It uses `https`, or `http` when `PORTAL_ALLOW_HTTP` is `true`. A URL with a user name or password gets 400 that names `url`.
- `url` starts with `https://`, or `http://` when `PORTAL_ALLOW_HTTP` is `true`. The scheme check ignores case.
- With `PORTAL_ALLOW_HTTP` off, a `url` host in a loopback, private, shared, link-local, multicast, reserved, benchmark, or documentation range gets 400 that names `url`. So does `localhost` or a name that ends in `.localhost`, with any number of final dots (ADR-0033, REQ-1203).
- The IPv4 ranges are `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, and `240.0.0.0/4`, which holds `255.255.255.255`.
- The IPv6 ranges are `::/96`, `100::/64`, `fc00::/7`, `fe80::/10`, `fec0::/10`, `ff00::/8`, and an IPv4-mapped address in an IPv4 range. The translation prefixes `::ffff:0:0:0/96`, `64:ff9b::/96`, `64:ff9b:1::/48`, `2002::/16`, and `2001::/32` get 400 whole, whatever IPv4 address they carry.
- The check reads the parsed host, so hex, whole-number, octal, and short IPv4 forms also get 400. It does no DNS lookup, so a name that resolves to a private address still passes.
- `url` text with whitespace, a control character, a backslash, or an `@` before the host gets 400 that names `url`. The Svix server gets no call (REQ-1103).
- The portal stores, returns, and sends to Svix the parsed `url.href`, not the raw text. `https://Hooks.Example.COM` becomes `https://hooks.example.com/`.
- `eventTypes` is optional. It holds 1 to 11 unique names, each one of the 11 event types.
- A secret value holds 1 to 512 visible ASCII characters with no space.
- `username` holds 1 to 128 visible ASCII characters with no colon.
- `headerName` holds 1 to 64 characters. It starts with a letter and holds only letters, digits, and hyphens.
- A reserved `headerName` gets 400. The reserved names are `Authorization`, `Content-Type`, `Content-Length`, `Host`, `User-Agent`, `Connection`, `Keep-Alive`, `Proxy-Authorization`, `TE`, `Trailer`, `Transfer-Encoding`, and `Upgrade`.
- Svix v1.105.0 also refuses `Age`, `Cache-Control`, `Content-Encoding`, `Content-Language`, `Content-Location`, `Expires`, `Pragma`, `Proxy-Authenticate`, and `Warning`. These nine names get 400 too (ADR-0036, REQ-1302).
- `Proxy-Connection`, `Http2-Settings`, `Max-Forwards`, and `Expect` get 400 as well. A proxy may drop or act on them (S-006).
- Any name with a `svix-`, `x-svix-`, `webhook-`, `x-amz-`, or `x-amzn-` prefix also gets 400. The check ignores case.
- A partner name holds 1 to 100 characters, and a `description` holds at most 200. Both count code points, as JSON Schema `maxLength` does, so an emoji counts as one character (REQ-1203).
- An id in a path must look like `app_` or `ep_` followed by letters or digits.

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. `details` lists `field` and `message` pairs.

| Status | Code | When |
|--------|------|------|
| 400 | `VALIDATION_ERROR` | The request breaks the contract. `details` names each field |
| 401 | `UNAUTHORIZED` | The token is missing, malformed, unknown, or wrong |
| 404 | `NOT_FOUND` | The partner or endpoint does not exist for this caller, or the route does not exist. A path part over 100 characters also gets 404 |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The message is fixed |
| 502 | `UPSTREAM_ERROR` | Svix failed or did not answer. The message is fixed and holds no Svix text. The portal logs one error line, `webhook service call failed`, with the operation name and the Svix status code only. Each Svix call makes one try with a 5 s timeout, so a hung Svix gives 502 in about 5 s (ADR-0038, REQ-1402) |

Router errors come before any route or hook, so they also come before the token check (ADR-0032, REQ-1204):

- A path with a broken percent code gets 400 `VALIDATION_ERROR` "The request cannot be read.".
- A path part over 100 characters gets 404 `NOT_FOUND` "The route does not exist.". Fastify raises 414 there, and the portal maps it to 404.
- Any other router error gets 500 `INTERNAL_ERROR`. The log line names the error code only.
- Each of these replies carries `X-Content-Type-Options: nosniff`, as every other portal reply does (ADR-0032).
- No reply holds the raw path. The request log line names a refused path as `(router error)`.

## Write order on create

An endpoint with auth headers starts disabled. The portal writes its headers, then enables it. If a step fails, the portal deletes the endpoint and returns 502.

## Write order on an auth change

`PUT /v1/endpoints/{endpointId}/auth` writes the endpoint metadata first, then the headers (ADR-0036, REQ-1302).

- If the metadata write fails, the portal returns 502. The metadata and the headers stay as they were.
- If the header write fails, the portal writes the old metadata back and returns 502. The old headers stay in place.

The portal never holds the old header secrets, so it can restore only the metadata.

## Undo on a failed onboarding

`POST /v1/partners` creates the Svix application, then writes its token hash to the metadata. If that write fails, the portal deletes the new application and returns 502 (ADR-0036, REQ-1302). No partner without a token hash stays in the list.

A failed undo logs one error line, `webhook service undo failed`, with the operation name and the Svix status code only. The reply stays 502, with the first error.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SVIX_SERVER_URL` | An http or https URL | Required |
| `SVIX_AUTH_TOKEN` | A Svix token | Required |
| `PORTAL_OPERATOR_TOKEN` | 32 or more characters | Required |
| `PORTAL_ALLOW_HTTP` | `true` or `false` | `false` |
| `PORT` | 1 to 65535 | `3200` |
| `HOST` | An address | `127.0.0.1` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable and never echoes its value.

## Spans

With tracing on, the portal sends a `{method} {route template}` server span for each request as `partner-portal`. Each Svix call makes a child client span with `server.address` and `server.port`. No token, header, or body reaches a span. Each request log line gains `trace_id` and `span_id`.
