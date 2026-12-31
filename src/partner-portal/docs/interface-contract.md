# partner-portal: interface contract

The contract is [openapi.yaml](../openapi.yaml). The service also serves it at `GET /openapi.yaml`. The service listens on port 3200.

## Operations

The contract holds 23 operations. The service also serves the page at `GET /` and its script at `GET /app.js`.

| Operation | Method and path | Caller | Result |
|-----------|-----------------|--------|--------|
| `getHealth` | `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `getContract` | `GET /openapi.yaml` | anyone | 200 with this contract |
| `getDeveloperPage` | `GET /developers` | anyone | 200 with the quick start, the rules, and every event, as HTML |
| `getDeveloperStyle` | `GET /developers.css` | anyone | 200 with the style of that page |
| `getEventSchema` | `GET /developers/schemas/{file}` | anyone | 200 with one JSON Schema, such as `order.created.schema.json`. 404 for any other name |
| `getSampleReceiver` | `GET /developers/samples/{file}` | anyone | 200 with one sample receiver as plain text. 404 for any other name |
| `createPartner` | `POST /v1/partners` | operator | 201 with `id`, `name`, `createdAt`, and `token` |
| `listPartners` | `GET /v1/partners` | operator | 200 with `data`. Items hold no token or hash |
| `reissuePartnerToken` | `POST /v1/partners/{partnerId}/token` | operator | 200 with a token that works and `oldTokenRevoked`. The old token gets 401 when it is true |
| `listEventTypes` | `GET /v1/event-types` | partner | 200 with the 11 type names. 502 when Svix fails |
| `createEndpoint` | `POST /v1/endpoints` | partner | 201 with the endpoint view |
| `listEndpoints` | `GET /v1/endpoints` | partner | 200 with `data` |
| `getEndpoint` | `GET /v1/endpoints/{endpointId}` | partner | 200 with the endpoint view |
| `changeEndpoint` | `PATCH /v1/endpoints/{endpointId}` | partner | 200 with the endpoint view |
| `enableEndpoint` | `POST /v1/endpoints/{endpointId}/enable` | partner | 200 with the endpoint view |
| `deleteEndpoint` | `DELETE /v1/endpoints/{endpointId}` | partner | 204 |
| `replaceEndpointAuth` | `PUT /v1/endpoints/{endpointId}/auth` | partner | 200 with the endpoint view |
| `getEndpointSecret` | `GET /v1/endpoints/{endpointId}/secret` | partner | 200 with `{ "key": "whsec_..." }` |
| `rotateEndpointSecret` | `POST /v1/endpoints/{endpointId}/secret/rotate` | partner | 200 with the new `{ "key": "whsec_..." }` |
| `listAttempts` | `GET /v1/endpoints/{endpointId}/attempts` | partner | 200 with `data` and `nextCursor` |
| `retryMessage` | `POST /v1/endpoints/{endpointId}/messages/{messageId}/retry` | partner | 202 with `messageId` |
| `replayFailed` | `POST /v1/endpoints/{endpointId}/replay` | partner | 202 with `since` |
| `sendTestEvent` | `POST /v1/endpoints/{endpointId}/test` | partner | 202 with `messageId` |

The pages and their files need no token. Each one sends `Content-Security-Policy: default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` and `X-Content-Type-Options: nosniff`.

## Auth

Every `/v1/` route needs `Authorization: Bearer {token}`. The Bearer scheme word matches in any letter case (RFC 9110).

- Operator routes take the value of `PORTAL_OPERATOR_TOKEN`.
- Partner routes take a partner token of the form `pp.{partnerId}.{secret}`.
- A partner token on an operator route gets 401. The operator token on a partner route gets 401.
- The portal compares tokens and SHA-256 digests with `timingSafeEqual`.
- A partner route reads and writes only inside the partner's own Svix application.
- An endpoint id from another application gets 404, the same as an unknown id.

`/health`, `/openapi.yaml`, `/`, and `/app.js` need no token.

## Caching and request logs

- Each `/v1/` reply carries `Cache-Control: no-store` (REQ-2106). A router error carries no partner data and no such header.
- A request log line names the route template, never the path, the query, or a header, `Host` included (REQ-2107). An unknown route logs no `url`.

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

Each endpoint reply holds `id`, `url`, `description`, `eventTypes`, `auth`, `disabled`, and `createdAt`. An empty `eventTypes` means every type. `auth` holds `type`, plus `headerName` for `apiKey` and `username` for `basic`. No reply holds a token, key, or password.

## Changing an endpoint

`changeEndpoint` takes `url`, `description`, `eventTypes`, and `auth` (ADR-0057). Each is optional, and the body holds at least one.

- A field that the body leaves out stays as it is. `eventTypes: null` means every type.
- Each field follows the rules in [Validation](#validation). The portal looks up the host only when the URL changes.
- If Svix stores any auth header for the endpoint, a new `url` needs `auth` in the same call. The same applies if the endpoint view shows an auth option. Without `auth`, the reply is 400 and names that field. A stolen partner token therefore can't send the stored secret to another address.
- The portal writes the new headers first, and then the other fields in one Svix call. After a 502, the old URL can get the new secret. Send the same change again.

`enableEndpoint` turns a disabled endpoint on. An endpoint that is on stays on. The portal answers 409 `CONFLICT` in two cases, and the endpoint stays off:

- The stored URL breaks the rules for a new endpoint. Change the URL first.
- Svix holds no auth header for an endpoint with an auth option. Set the auth first.

Events that `core-api` published while the endpoint was off never arrive, and a replay does not send them.

## Rotating the signing secret

`rotateEndpointSecret` makes a new signing secret (ADR-0058). For 24 hours, the `svix-signature` header holds a signature of each secret, so a receiver with either one accepts the delivery. The partner must put the new secret in its receiver in that time.

- One endpoint takes ten rotations in 24 hours. A further one gets 409 `CONFLICT`.
- If the reply gets lost, `getEndpointSecret` returns the secret in use.

## Delivery log

`listAttempts` shows each delivery attempt of one endpoint, newest first (ADR-0055).

- `limit` takes 1 to 50 and defaults to 20. `status` takes `failed` or `delivered`. `cursor` takes the `nextCursor` of an earlier page. The last page has `nextCursor: null`.
- `status` reads `delivered`, `failed`, `pending`, or `sending`. `trigger` reads `automatic` for the Svix schedule and `manual` for a retry or a replay.
- `response` holds the first 1,000 characters of the response text. A reader must show it as text, because the partner's server wrote it.
- `statusCode` is null when no response came. `response` then reads `No HTTP response came.` for every fault, so no partner learns which internal names or addresses exist.
- `eventId` is null for a test event.

## Sending again

Each of these calls answers 202 before Svix delivers, so the log shows the result.

- `retryMessage` sends one message again, whether it arrived before or not. The `svix-id` stays the same, so a receiver can drop a repeat. If the retry fails, Svix makes no more automatic tries for that message.
- `replayFailed` takes `since`, a past date and time with a time zone, at most 14 days ago. It sends each message whose last attempt failed. One endpoint takes one replay a minute, and one partner takes five. A further one gets 429.
- A replay gets 409 `CONFLICT` unless the newest attempt at the endpoint arrived. So fix the receiver, send a test event, and then replay.
- `sendTestEvent` takes `eventType`, a type that the endpoint takes. It sends the example of the event schema to this endpoint only (ADR-0056).
- A disabled endpoint gets 409 `CONFLICT` on all three, because Svix would accept the call and deliver nothing.

## Validation

- `url` is absolute and holds at most 2048 characters, both as sent and after parsing. It uses `https`, or `http` when `PORTAL_ALLOW_HTTP` is `true`. A URL with a user name or password gets 400 that names `url`.
- `url` starts with `https://`, or `http://` when `PORTAL_ALLOW_HTTP` is `true`. The scheme check ignores case.
- With `PORTAL_ALLOW_PRIVATE_HOSTS` off, a `url` host in a loopback, private, shared, link-local, multicast, reserved, benchmark, or documentation range gets 400 that names `url`. So does `localhost` or a name that ends in `.localhost`, with any number of final dots (ADR-0033, REQ-1203).
- The IPv4 ranges are `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.88.99.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/4`, and `240.0.0.0/4`, which holds `255.255.255.255`.
- The only public IPv6 range is `2000::/3`. Inside it, `2001::/32`, `2001:2::/48`, `2001:db8::/32`, `2002::/16`, and `3fff::/20` get 400. An IPv4-mapped address follows its IPv4 range. Any other address gets 400, such as `::1`, `fc00::/7`, `fe80::/10`, and the NAT64 prefixes.
- The check reads the parsed host, so hex, whole-number, octal, and short IPv4 forms also get 400. 
- With `PORTAL_ALLOW_PRIVATE_HOSTS` off, the portal also asks DNS for the A and AAAA records of a host name (ADR-0050, REQ-2101). Each address must be public. A private address, no address, a DNS fault, and no answer within 3 s share one reply. It is a 400 with the text "must name a host whose DNS addresses are all public".
- `url` text with whitespace, a control character, a backslash, or an `@` before the host gets 400 that names `url`. The Svix server gets no call (REQ-1103).
- The portal stores, returns, and sends to Svix the parsed `url.href`, not the raw text. `https://Hooks.Example.COM` becomes `https://hooks.example.com/`.
- `eventTypes` is optional. It holds 1 to 11 unique names, each one of the 11 event types.
- A secret value holds 1 to 512 visible ASCII characters with no space.
- `username` holds 1 to 128 visible ASCII characters with no colon.
- `headerName` holds 1 to 64 characters. It starts with a letter and holds only letters, digits, and hyphens.
- A reserved `headerName` gets 400. The reserved names are `Authorization`, `Content-Type`, `Content-Length`, `Host`, `User-Agent`, `Connection`, `Keep-Alive`, `Proxy-Authorization`, `TE`, `Trailer`, `Transfer-Encoding`, and `Upgrade`.
- Svix v1.105.0 also refuses `Age`, `Cache-Control`, `Content-Encoding`, `Content-Language`, `Content-Location`, `Expires`, `Pragma`, `Proxy-Authenticate`, and `Warning`. These nine names get 400 too (ADR-0036, REQ-1302).
- `Proxy-Connection`, `Http2-Settings`, `Max-Forwards`, and `Expect` get 400 as well. A proxy may drop or act on them (S-006).
- `Cookie`, `Forwarded`, `Via`, and `X-Real-IP` get 400 too (REQ-2102).
- Any name with a `svix-`, `x-svix-`, `webhook-`, `x-amz-`, `x-amzn-`, or `x-forwarded-` prefix also gets 400. The check ignores case.
- A partner name holds 1 to 100 characters, and a `description` holds at most 200. Both count code points, as JSON Schema `maxLength` does, so an emoji counts as one character (REQ-1203). A control character, a line break, or a lone surrogate gets 400 (REQ-2102).
- An id in a path must look like `app_` or `ep_` followed by letters or digits.

## Request bodies

- A JSON body must be UTF-8 text (ADR-0043, REQ-1505). The parser accepts no `charset` parameter, `utf-8`, and `utf8`, in any case and with or without quotes.
- Any other charset or a byte run that is not valid UTF-8 gets 400 `VALIDATION_ERROR`. Svix gets no write for it.
- An empty body with a JSON content type reads as no body. A token `POST` or an endpoint `DELETE` with that header works. A route that needs a body still gets 400 with its field details.

## Errors

Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. `details` lists `field` and `message` pairs.

| Status | Code | When |
|--------|------|------|
| 400 | `VALIDATION_ERROR` | The request breaks the contract. `details` names each field |
| 400 | `VALIDATION_ERROR` | A body that is not UTF-8 JSON, raw HTTP that Node refuses, or an HTTP/1.1 request with no `Host`. The message is "The request cannot be read." See Request bodies and Raw HTTP errors |
| 401 | `UNAUTHORIZED` | The token is missing, malformed, unknown, or wrong |
| 404 | `NOT_FOUND` | The partner or endpoint does not exist for this caller, or the route does not exist. A path part over 100 characters also gets 404. An unknown route gets 404 before the body parser and the token check. If the unread body then holds a bad chunk, a raw 400 can follow on the same socket, which then closes. |
| 409 | `CONFLICT` | A send finds the endpoint disabled, or a replay finds that the newest attempt has not arrived. A turn-on finds a URL that breaks the rules or no auth header. A rotation passes the limit of ten in 24 hours |
| 429 | `RATE_LIMITED` | An endpoint got a second replay in a minute, a partner sent over five replays, an address sent over 600 requests in a minute, a partner did, or an address sent 20 wrong tokens. See Rate limits |
| 500 | `INTERNAL_ERROR` | An unexpected fault. The message is fixed |
| 502 | `UPSTREAM_ERROR` | Svix failed or did not answer. The message is fixed and holds no Svix text. The portal logs one error line, `webhook service call failed`, with the operation name and the Svix status code only. `svixStatus` holds an HTTP status only, so a timeout or a lost connection gives none. Each Svix call makes one try with a 5 s timeout, so a hung Svix gives 502 in about 5 s (ADR-0038, REQ-1402). If Svix stops answering between the two calls of a change, the undo waits 5 s as well, and the 502 takes about 10 s (ADR-0042) |

Router errors come before any route or hook, so they also come before the token check (ADR-0032, REQ-1204):

- A path with a broken percent code gets 400 `VALIDATION_ERROR` "The request cannot be read.".
- A path part over 100 characters gets 404 `NOT_FOUND` "The route does not exist.". Fastify raises 414 there, and the portal maps it to 404.
- Any other router error gets 500 `INTERNAL_ERROR`. The log line names the error code only.
- Each of these replies carries `X-Content-Type-Options: nosniff`, as every other portal reply does (ADR-0032).
- No reply and no log line holds the raw path.

## Rate limits

Every route except `/health` counts against the address. An operator or partner route then checks the count of wrong tokens, before it reads the token or Svix. A call with no token gets 401 and does not count. A partner that passes counts against its own limit. A failed Svix call is no wrong token.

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

## Lost create replies

Svix can apply a create while its reply gets lost. The portal sends a random UUID as `uid` with each endpoint and application create, and deletes a leftover by it (ADR-0042, REQ-1506).

- A 4xx reply from Svix starts no undo. Any other failure starts one.
- After a lost connection or a 5xx, the undo tries at once, then 1 s, 5 s, and 15 s after the failure. The 502 waits for the first try, for at most 1 s.
- After a timeout, the 502 goes out at once. The undo then makes 3 tries, at 1 s, 5 s, and 15 s.
- The undo ends at the first delete that finds the record.
- With 500 undos open, a further lost create starts none. It logs `webhook service create unconfirmed` at once (REQ-2105).

An undo that ends without a delete logs one line:

| Last try | Level and line | `operation` |
|----------|----------------|-------------|
| 404 | warn, `webhook service create unconfirmed` | `createEndpoint` or `createApplication` |
| Any other failure | error, `webhook service undo failed`, with `svixStatus` | `deleteEndpoint` or `deleteApplication` |

Both lines hold `partnerId` for an endpoint. For a new partner, they hold it once Svix has answered with the id. No reply and no line holds the `uid`.

## Write order on create

An endpoint with auth headers starts disabled. The portal writes its headers, then enables it. If a step fails, the portal deletes the endpoint and returns 502. A failed delete logs `webhook service undo failed` with `partnerId` (REQ-1506).

## Write order on an auth change

`PUT /v1/endpoints/{endpointId}/auth` writes the endpoint metadata first, then the headers (ADR-0036, REQ-1302).

- If Svix refuses the metadata write with a 4xx status, the portal returns 502. The metadata and the headers stay as they were.
- If the metadata write fails in any other way, Svix may hold the new metadata. The portal writes the old metadata back and returns 502 (REQ-1506).
- If the header write fails, the portal writes the old metadata back and returns 502. The old headers stay in place.

The portal never holds the old header secrets, so it can restore only the metadata.

## Write order on a token reissue

`POST /v1/partners/{partnerId}/token` makes two metadata writes (ADR-0051, REQ-2103).

- The first write adds the hash of the next token. Both tokens work until the second write.
- If the first write fails, the portal writes the old metadata back and returns 502. The old token still works.
- The second write keeps the next hash only.
- If the second write fails, the portal returns 200 with the next token and `oldTokenRevoked: false`. It logs one error line, `old partner token not revoked`, with `partnerId`. The old token may still work, so reissue again to revoke it.
- A call with no reply may have revoked the old token. Reissue again.

## Undo on a failed onboarding

`POST /v1/partners` creates the Svix application, then writes its token hash to the metadata. If that write fails, the portal deletes the new application and returns 502 (ADR-0036, REQ-1302). A partner without a token hash stays in the list only if that delete fails too.

A failed undo logs one error line, `webhook service undo failed`, with the operation name and the Svix status code. The line also holds `partnerId`. The reply stays 502, with the first error.

## Stop

`SIGTERM` and `SIGINT` start a clean stop (ADR-0041, REQ-1502).

- An open request still gets its reply. The last reply on each socket carries `Connection: close`. A request that arrives on an open socket during the stop gets its normal reply too, not a 503.
- Once no request has been open for 250 ms, the service closes every remaining socket. With no request open, the HTTP server closes within 2 s.
- After 8 s, the service closes every socket, whatever it carries.

A stop also ends each open create and undo within 1 s, after the HTTP server has closed (ADR-0042, REQ-1506):

- A create still in flight then has no client. It gets 500 ms to end, and then one delete by its `uid`.
- An undo that had no try yet gets one at once. No undo gets a second try.
- Each one that did not delete its record logs one line. The line is the warning if the last try got 404, and the failed line in any other case.

## Settings

| Variable | Values | Default |
|----------|--------|---------|
| `SVIX_SERVER_URL` | An http or https URL with no user part, query, or fragment. A path or a final slash is valid. The portal drops outer whitespace | Required |
| `SVIX_AUTH_TOKEN` | A Svix token of visible ASCII characters, `!` to `~`. The portal drops outer whitespace | Required |
| `PORTAL_OPERATOR_TOKEN` | 32 or more visible ASCII characters, `!` to `~` | Required |
| `PORTAL_ALLOW_HTTP` | `true` or `false`. `true` accepts `http` endpoint URLs | `false` |
| `PORTAL_ALLOW_PRIVATE_HOSTS` | `true` or `false`. `true` accepts any endpoint host and skips the DNS check. For local runs only | `false` |
| `PORT` | 1 to 65535 | `3200` |
| `HOST` | An IP address or a host name. Any address beyond loopback needs both TLS files | `127.0.0.1` |
| `TLS_CERT_FILE` | The path of a PEM certificate, with its chain. It needs `TLS_KEY_FILE` | Unset. The service serves HTTP |
| `TLS_KEY_FILE` | The path of its PEM key, with no passphrase. It needs `TLS_CERT_FILE` | Unset |
| `RATE_LIMIT_PER_MINUTE` | A whole number from 1 to 1000000. The most requests from one caller in a minute | `600` |
| `AUTH_FAILURES_PER_MINUTE` | A whole number from 1 to 1000000. The most wrong credentials from one address in a minute | `20` |
| `TRUSTED_PROXY_ADDRESSES` | IP addresses and CIDR ranges split by commas, and no range wider than /8. The proxies whose `X-Forwarded-For` names the caller | none (ADR-0060) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | An http or https URL, such as `http://127.0.0.1:4318` | Unset. Tracing is off |
| `OTEL_SDK_DISABLED` | `true` or `false` | `false` |
| `OTEL_BSP_SCHEDULE_DELAY` | 1 to 60000 ms | `500` |

A missing or bad value stops the start with exit code 1. The error names the variable and never echoes its value.

Any other `HOST` form gives `HOST must be an IP address or a host name.` A listen fault prints only its call and code, such as `getaddrinfo ENOTFOUND`. The system message would show the `HOST` value (ADR-0043, REQ-1504). A bad `SVIX_SERVER_URL` gives `SVIX_SERVER_URL must be an absolute http or https URL with no user part, query, or fragment.` An empty `?` or `#` counts too. A bad token gives `SVIX_AUTH_TOKEN must hold visible ASCII characters only, with no space.` A bad `PORTAL_OPERATOR_TOKEN` gives the same token message with its own name, after the length check.

## TLS

With both TLS files set, the portal serves HTTPS only, with TLS 1.2 or later (ADR-0047). These rules apply:

- With neither file, a `HOST` beyond loopback stops the start. No setting turns this off.
- A file that the service can't read, a pair that does not match, or a certificate that is not valid now stops the start. The error names the setting only.
- `SIGHUP` loads renewed files with no restart. A bad pair changes nothing and logs an error.
- The start and each reload log `certificateExpiresAt`.
- A client gets 10 s to finish the handshake.

`SVIX_SERVER_URL` must use `https` unless its host is a loopback address. It carries a token on each call. The error is `SVIX_SERVER_URL must use https unless its host is a loopback address.` A redirect from Svix gives 502. `NODE_EXTRA_CA_CERTS` adds a private authority.

## Spans

With tracing on, the portal sends a `{method} {route template}` server span for each request as `partner-portal`. Each Svix call makes a child client span with `server.address` and `server.port`. No token, header, or body reaches a span. Each request log line gains `trace_id` and `span_id`.
