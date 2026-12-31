# webhook-dispatcher: quirks

## Delivery is at least once

SQS can return a message twice, and a failed send keeps it on the queue. Svix refuses a repeat `eventId` in the same application with 409, so a repeat creates no second message (ADR-0014).

## A 409 is no proof of delivery

Svix stores a message, and then puts it on its own queue. A stop between the two leaves a message that Svix never sends. `src/repair.ts` checks each 409 for that case, and asks for a resend (ADR-0068). A few limits follow:

- A resend is one try. If the partner refuses it, Svix does not try again by itself, and ends the tries that were still to come.
- The dispatcher keeps its list of resends in memory for 30 minutes. A restart forgets it, so one more repeat is possible.
- The wait of a minute for a first try covers Svix, which takes up its own unfinished work after 45 s. A slower queue can lead to a repeat with the same `svix-id`.
- An endpoint that was off at the time of the event, and is on at the check, gets the event too.
- The sender sets no idempotency key. Svix keeps the answer of a key for 12 hours, so a replayed event would get that answer and no check.

## The SDK has no `eventType.update`

The `svix` 2.11.2 SDK has `eventType.upsert` but no `eventType.update`. The registry calls `create` first. On a 409 it calls `upsert` with the same body.

## Each Svix call makes one try

The `Svix` client takes `requestTimeout` in milliseconds and `numRetries`. The dispatcher sets 5000 and 0 (ADR-0038). The SDK default of 2 retries gives each try its own timeout. With `requestTimeout` alone, a Svix server that does not respond still stalled the poll loop for about 15 s. With one try, a hung call fails in about 5 s. A failed send keeps its queue message, so SQS redelivery replaces the SDK retries. A brief Svix fault then delays a delivery by one visibility timeout (0000050 R-001). The 5 s bound holds per call, not per list. A repeated page iterator, or more than 1000 pages, fails the list. The poll loop then never spins on it (0000050 S-001).

## An unknown route gets 404 before the body parser

An `onRequest` hook in the routes scope answers 404 `NOT_FOUND` for a request that matches no route. The body parser never runs, so a bad JSON body, a 2 MB body, or an unknown content type there gets 404. `POST /health` has no route, so it gets 404 with a bad body too (REQ-1403). The hook sits after the tracing plugin.

## The fake AWS server skips signature checks

`tests/system/fake-aws.ts` ignores the SigV4 signature, so the SDKs sign with dummy keys. The fake uses a 2 s visibility timeout so that a failed message returns quickly. A real queue uses its own visibility timeout, so only the Mac check proves that behaviour.

## One application list for each batch

The sender lists every Svix application once per batch (R-007). 200 applications list in 11 ms, so a cache would gain little, and a new partner would miss events until it expired (ADR-0049).

## The dispatch delay grows with partners times events

Each event costs one Svix call per partner. A Svix server on one machine of 4 cores takes about 2,000 calls a second, whatever the number in flight. Below that rate the delay stays small. Above it, the queue grows.

| Partners | Events a second | Calls a second | Delay p95 |
|----------|-----------------|----------------|-----------|
| 100 | 5 | 500 | 87 ms |
| 100 | 10 | 1,000 | 106 ms |
| 100 | 15 | 1,500 | 184 ms |
| 200 | 5 | 1,000 | 138 ms |
| 500 | 2 | 1,000 | 338 ms |
| 1,000 | 1 | 1,000 | 584 ms |

The agent measured these on 2026-12-27 with one dispatcher, Svix v1.105.0, and PostgreSQL on that machine. Each run lasted 5 s, and the table holds the slower of two runs. The applications had no endpoint. With an endpoint each, 200 partners at 5 events a second gave 169 ms.

- Endpoints that refuse cost more, because Svix tries each delivery again. 200 partners at 5 events a second, with 200 more whose endpoints refused, gave 686 to 1,522 ms.
- Under load, Svix opened all 100 connections that PostgreSQL allows by default. Another client of that database then gets an error. `SVIX_DB_POOL_MAX_SIZE` limits them (ADR-0070).
- A burst takes its calls divided by 2,000, in seconds. For 100 partners, 50 events at once passed 2 s.
- A Svix server on another host adds its network delay to each call. With 20 ms, a burst took 7.5 s at 8 calls in flight, 2.6 s at 32, and 1.9 s at 64. Raise `SVIX_MAX_IN_FLIGHT` there.
- A full batch is 10 events. Keep the visibility timeout of the queue above the time of 10 calls per partner. The default of 30 s holds for 1,000 partners with no CPU limit. A longer batch does no harm with one dispatcher, because nothing else reads the queue.
- To measure another machine, see [README.md](README.md#measure-the-dispatch-delay).

## The Svix message id is a span event

A catalogue event goes to every application, so one process span can create many Svix messages. Each message id goes on the process span as a `svix message created` event with `svix.message.id`. The process span has no `svix.message.id` attribute.

## The application list makes its own trace

`GET /api/v1/app/` runs once per batch, before any process span starts. Its client span starts a short root trace of its own. In CloudWatch, filter on `service("core-api")` to find the event traces.

## Router errors skip the error handler

Fastify's router raises `FST_ERR_BAD_URL` (400) for a broken percent code and `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 100 characters. These go to the `frameworkErrors` option before any route or hook runs. `sendRouterError` in `src/app.ts` maps the 400 to 400 `VALIDATION_ERROR`, and every other router error to 404 `NOT_FOUND`. It sets `nosniff` itself, since the `onSend` hook never runs there (ADR-0032).

## A router error starts no server span

Fastify builds the logger for a router error with its default factory, not the tracing factory. So a router error starts no server span. A bad URL leaves no line. Any other router error leaves one error line, `router error`, with its code (REQ-2107).

## The request log line names the route template

A custom `req` serializer writes the method, the route template, and the client address. It never writes the raw path, the query, or a header, `Host` included. An unmatched request, such as a router error or an unknown path, logs no url (REQ-1204).

## Declare each route after the tracing plugin

Each route sits in the plugin that `buildApp` registers after `tracingPlugin`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.

## Each SQS call has a time limit

An SQS call that never answers used to stall the poll loop with no log line. `bounded` in `src/sqs-api.ts` gives each call its own `AbortController` and races it against a timer (ADR-0041). A receive may take `SQS_WAIT_SECONDS` plus 5 s, so a quiet long poll never fails. A delete may take 5 s. The race also ends a stalled reply body and a stalled credential lookup.

The SDK `requestTimeout` option isn't enough. It bounds each try, not the call, and misses a stalled body.

An aborted receive can use up one of the 5 receives that SQS allows before the dead-letter queue (0000051 R-006).

## The signal handlers come before the event type calls

A container runs the service as process 1, which ignores a signal that has no handler. The event type calls at the start can take several seconds when Svix does not answer. So `src/server.ts` sets the handlers first, and a stop at that time exits with 0 at once (REQ-2502).

## A stop can wait for the last batch

A stop aborts an open receive, but it keeps a batch that SQS has returned. Each delete waits 5 s if SQS doesn't answer, and the deletes run one after another. A full batch of 10 then holds the stop for up to 50 s (0000051 R-005). A `SIGKILL` before that loses no event. SQS returns each message, and Svix refuses the repeat with 409 (ADR-0014).

## Events can arrive out of order

The sender keeps several Svix calls in flight for each batch. Two events that `core-api` sends close together can reach a partner in either order. SQS and EventBridge keep no order either. A partner that needs order sorts by `occurredAt` (ADR-0035).

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039, ADR-0043). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

## A bad chunk can follow an early 404

The 404 for an unknown route goes out before the service reads the body. If that body then holds a bad chunk, Node's parser fails and a raw 400 follows on the same socket. The socket then closes. A client that pairs replies with requests needs to stop at the first one.

## A stop closes idle sockets

`src/stop-rule.ts` holds the stop rule (ADR-0041). Each of the six services keeps its own copy, so a change needs the same edit in all six. By default, a stop closes a keep-alive socket only if it is idle when the stop starts. It then waits for a socket that sent nothing, or one whose last reply kept it alive. The rule closes every socket once no request has been open for 250 ms. It closes every socket after 8 s, whatever it carries. A request that never ends its body holds a stop for those 8 s.

`return503OnClosing` is `false`, because no contract lists 503. `HOST=localhost` can bind a second address. A stop can cut a reply in flight on that one (0000051 R-013).

## TLS is one of six copies

`src/tls.ts` is the same file in all six services, and a `core-api` test compares them (ADR-0047). `HOST=localhost` can bind two addresses, and `SIGHUP` renews the certificate of the first one only. The stop rule misses a silent socket on the second one. With TLS on, closing the terminal does not stop the service, because `SIGHUP` means reload. A socket that never finishes its handshake counts as a silent socket, so a stop closes it.

## An event for an unknown partner stays on the queue

The dispatcher matches `partnerId` with the application list of the batch. An operator can type a wrong id, or delete a partner while an event waits. The dispatcher writes one error line for each try, and SQS moves the event to the dead-letter queue. There the operator finds it (ADR-0068). The portal and `core-api` share no partner list.
