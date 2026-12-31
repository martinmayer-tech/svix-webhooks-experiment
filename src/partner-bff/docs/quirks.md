# partner-bff: quirks

## An id outside the contract pattern gets 404 without a receiver call

`GET /v1/webhooks/{id}` checks the id against `^[A-Za-z0-9_-]{1,128}$` first. An id outside that pattern can't name a stored event. The BFF answers 404 and makes no receiver call. The contract lists 400 for this route only for a path with a broken percent code (ADR-0032). The BFF sets `routerOptions.maxParamLength` to 1024, as the receiver does. An id of 101 to 128 characters reaches the receiver, and an id over 128 gets 404, not Fastify's 414. A path part over 1024 characters gets 414 from the router, and the router error handler maps it to 404.

## Vary: Origin goes with the CORS header

When `BFF_ALLOWED_ORIGIN` holds a value, every reply carries `Vary: Origin`. Only a request from the allowed origin also gets `Access-Control-Allow-Origin`. A shared cache then never serves one origin's reply to another.

## Router errors skip the error handler

Fastify's router raises `FST_ERR_BAD_URL` (400) for a broken percent code and `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 1024 characters. These go to the `frameworkErrors` option before any route or hook runs. The handler in `src/app.ts` maps them to 400 and 404 in the BFF envelope. It sets `nosniff` and the CORS headers itself, and makes no receiver call (ADR-0032).

## The request log line holds no caller text

A custom `req` serializer writes the method, the route template, and the client address. It never writes the path, the query, or a header, `Host` included (REQ-2107). An unmatched request logs no `url`.

## Two places set nosniff

A root `onSend` hook sets `X-Content-Type-Options: nosniff` on every BFF reply. Fastify skips `onSend` for a router error, so the router error handler sets the header itself (ADR-0032). The CORS headers stay as they were: the CORS `onSend` hook and the router error handler both set them.

## Receiver stats outside the contract give 502

The BFF checks each receiver list reply against the receiver contract. `stats.total` must be a whole number from 0. Each `byEventType` key must be an event type with a count from 1. Anything else gets 502, so a summary never shows a wrong shape.

## The 2 s cap covers the reply body

The 2 s cap runs from the start of the receiver call to the end of the JSON body. A receiver that sends headers in time but stalls on the body gets 502.

## A view needs a subject id

The BFF answers 502 for a stored event with no `data.id`, or no `data.order.id` for `order.status-changed`. The receiver schema check makes this case unlikely.

## A receiver 404 on the list gives 502

A 404 from the receiver list route means a wrong `RECEIVER_URL`. The BFF answers 502, not 404.

## A receiver 400 on the webhook list gives 400

The BFF copies the receiver cursor rule from `decodeCursor` in `src/partner-receiver/src/store.ts` (ADR-0031). A change there needs the same change in `src/list-query.ts`. If the two rules drift, the receiver answers 400. `GET /v1/webhooks` then answers 400 `VALIDATION_ERROR` with no `details`, not 502.

`GET /v1/summary` sends a fixed query, so a receiver 400 there means the receiver broke its contract. The summary answers 502 `UPSTREAM_ERROR` (ADR-0037). A receiver 400 on a read call also gives 502.

## A receiver URL with a user part stops the start

`RECEIVER_URL` must be an absolute http or https URL with no user name or password. A user part would break every receiver call, so the start fails at once with a fixed message (ADR-0037).

## The host check answers before the token check

A foreign `Host` gets 421 whatever the token. An unknown route gets 404 with no token, because the contract is public. A preflight never needs a token, since a browser can't send one there. It comes before the request limit too, because a browser hides the 429 of a refused preflight.

## The contract holds no OPTIONS operation

A hook answers the preflight, so `openapi.yaml` names it in the description only.

## Declare each route after the tracing plugin

Each route sits in the `withTracing` callback in `src/app.ts`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. HTTP/1.0 needs no `Host`, so the server serves that request. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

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
