# partner-receiver: quirks

## The logs redact the signature headers too

The design names the auth headers for redaction. The receiver also redacts `svix-signature` and `svix-timestamp` in each log line. It redacts `authorization` and the configured API key header as well.

## A request log line holds the method and the route only

The default Fastify request entry holds the `Host` header, the client address, and the query string. A custom `serializers.req` function cuts it to the method and the route pattern, such as `/v1/events/:id`. An unmatched request logs its path. A path that the router refuses logs `(router error)` in its place (REQ-1204). A stored event line adds the `svix-id` and the event type. With tracing on, each request line also holds `trace_id` and `span_id`. No line holds a header value, a secret, a token, or a body.

## An unknown or malformed event id gets 404

`GET /v1/events/{id}` answers 404 for any id that no stored event has. That includes an id outside the contract pattern. A malformed id tells a caller nothing more than an unknown one. The route lists 400 only for a path with a broken percent code, which the router refuses (ADR-0032). The route tests the id against `^[A-Za-z0-9_-]{1,128}$` before the store read (ADR-0031).

## A delivery with an off-pattern svix-id gets 400

`POST /webhooks` answers 400 for a signed delivery whose `svix-id` breaks the pattern. The read route answers 404 for the same id. The two replies differ because the read contract keeps 404 for a malformed id. An unsigned delivery still gets the fixed 401, whatever its `svix-id`. The reply and the log never hold the raw id.

## The timestamp check runs after the signature

The SDK reads `svix-timestamp` with `parseInt`, so it accepts signed text such as `+1766630400`, `1766630400abc`, or `1766630400.9` as a number. The receiver tests the header against `^[0-9]{1,12}$` after the signature passes and before the `svix-id` check. A miss gets 400 with a `svix-timestamp` detail. An unsigned delivery still gets the fixed 401 first, so the 400 tells a forger nothing (ADR-0037).

## The receiver checks the secret body at start

A `whsec_` prefix check alone passes a body that is not base64. `buildApp` then fails with the SDK message. `loadSettings` builds the SDK `Webhook` in a `try` block, so the decoder that verifies a delivery checks the secret first. A refusal throws a fixed message. The SDK message can echo part of the secret, so the receiver drops it (ADR-0037).

The SDK accepts a key of any length, even one byte. A probe forged a delivery against a one-byte key in 43 tries. Svix issues 24-byte keys, so `loadSettings` refuses a shorter key with the same fixed message (S-007).

## The path id limit is 1024 characters

Fastify sets `maxParamLength` to 100 by default. With that default, a longer path id gets 414 before any route code runs. The receiver raises the limit to 1024 through `routerOptions`, since the top-level option fires the FSTDEP022 warning in Fastify 5. So an id over 128 characters reaches the pattern check and gets 404. A path part over 1024 characters gets 414 from the router, and the router error handler maps it to 404 (ADR-0032).

## Router errors skip the error handler

Fastify's router raises `FST_ERR_BAD_URL` (400) for a broken percent code and `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 1024 characters. These go to the `frameworkErrors` option before any route or hook runs. `sendRouterError` in `src/app.ts` maps them to 400 and 404 in the receiver envelope, and sets `nosniff` itself (ADR-0032).

## Two places set nosniff

A root `onSend` hook sets `X-Content-Type-Options: nosniff` on every receiver reply. Fastify skips `onSend` for a router error, so the router error handler sets the header itself (ADR-0032).

## Each list reply counts the whole store

`stats` in each `GET /v1/events` reply counts every stored event, whatever `eventType`, `limit`, or `cursor` the call names (ADR-0021). The BFF summary reads the counts from one call with `limit` 1. The design route set holds no summary route.

## The body stays raw text

The receiver removes the Fastify JSON parser and keeps every body as raw text. `Webhook.verify` then checks the exact bytes Svix sent. The receiver parses the JSON only after the signature passes.

## A Compose Svix needs HOST=0.0.0.0 and TLS

The receiver binds to `127.0.0.1` by default. Svix in a Compose container has its own loopback, so it reaches the Mac only through `host.docker.internal`. The Mac guide starts the receiver with `HOST=0.0.0.0` for that reason, which needs a certificate (ADR-0047). `deploy/compose.trust.yaml` in `webhook-dispatcher` makes Svix trust it. CI runs Svix on the host network and keeps the default.

## A repeat skips the schema check

A `svix-id` already in the store gets 204 before the schema check runs. A repeat of a message whose first copy broke its schema gets 400 again, because the receiver never kept that `svix-id` (ADR-0022).

## A wrong secret shows only 401

A partner who copies the wrong signing secret sees 401 on every delivery. The reply never names the failed check. The partner compares `RECEIVER_SIGNING_SECRET` with the portal secret by hand.

## A repeat delivery span carries no event attributes

The receiver sets `event.id`, `event.type`, and `svix.message.id` on its `POST /webhooks` span only after the schema check passes. A repeat `svix-id` gets 204 before that check, so its span carries none of the three. Find a retry by its first delivery's `svix.message.id`.

## The receiver sets span attributes through the tracing package

The receiver calls `recordDeliveryAttributes` from `@svix-webhooks-experiment/tracing` after its checks. No receiver file imports an `@opentelemetry` package, as ADR-0026 sets. The REQ-803 unit tests read the in-memory exporter from `@svix-webhooks-experiment/tracing/testing`. A tracing unit test fails if any service file imports `@opentelemetry` directly.

## Declare each route after the tracing plugin

Each route sits in the `withTracing` callback in `src/app.ts`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. HTTP/1.0 needs no `Host`, so the server serves that request. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

## Events can arrive out of order or late

The receiver stores events in the order they arrive. The dispatcher keeps several Svix calls in flight, so two events sent close together can arrive in either order. An event that Svix could not deliver during an outage arrives on the next Svix retry, minutes later. The list sorts by arrival, so such an event shows as newest. Read `occurredAt` for the time of the write (ADR-0035).

## Each auth value has its own character rule

The start refuses only a value that no request can match (ADR-0043):

- A Bearer token ends at the first space, so `RECEIVER_READ_TOKEN` and `RECEIVER_AUTH_TOKEN` hold visible ASCII with no space.
- A header value keeps its inner spaces and tabs and loses its outer ones. So `RECEIVER_API_KEY` may hold inner ones only.
- The Basic pair travels as base64 of UTF-8. Only a colon in the user name can never match, because it ends the name. The password has no character check.

The portal is stricter. It refuses a space or a letter outside ASCII in each endpoint secret. So the receiver can start with a key or password that the portal never registers.

## A bad chunk can follow an early 404

The 404 for an unknown route goes out before the service reads the body. If that body then holds a bad chunk, Node's parser fails and a raw 400 follows on the same socket. The socket then closes. A client that pairs replies with requests needs to stop at the first one.

## A stop closes idle sockets

`src/stop-rule.ts` holds the stop rule (ADR-0041). Each of the six services keeps its own copy, so a change needs the same edit in all six. By default, a stop closes a keep-alive socket only if it is idle when the stop starts. It then waits for a socket that sent nothing, or one whose last reply kept it alive. The rule closes every socket once no request has been open for 250 ms. It closes every socket after 8 s, whatever it carries. A request that never ends its body holds a stop for those 8 s.

`return503OnClosing` is `false`, because no contract lists 503. `HOST=localhost` can bind a second address. A stop can cut a reply in flight on that one (0000051 R-013).

## The limiter is one of four copies

`src/rate-limit.ts` is the same file in `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0045). A `core-api` unit test fails when the copies differ, so a change needs the same edit in all four. The store tracks 10,000 callers for each limit. A flood of more callers pushes the oldest one out, blocked or not.

The same file reads `TRUSTED_PROXY_ADDRESSES` (ADR-0060). When a listed proxy sends the request, the service reads `X-Forwarded-For` from the right. The first address outside the list is the caller. A trusted range that also holds callers lets them forge an address, so list the balancer subnets only.

## TLS is one of six copies

`src/tls.ts` is the same file in all six services, and a `core-api` test compares them (ADR-0047). `HOST=localhost` can bind two addresses, and `SIGHUP` renews the certificate of the first one only. The stop rule misses a silent socket on the second one. With TLS on, closing the terminal does not stop the service, because `SIGHUP` means reload. A socket that never finishes its handshake counts as a silent socket, so a stop closes it.
