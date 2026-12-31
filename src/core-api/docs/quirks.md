# core-api: quirks

## Version holds

ADR-0006 holds three dev dependencies below their latest major.

| Library | Held at | Latest | Why | What lifts the hold |
|---------|---------|--------|-----|---------------------|
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 8.75.0 needs a version below 6.1.0 | A `typescript-eslint` release that supports TypeScript 7 |
| `@playwright/test` | 1.63.0 | 1.65.2 | The cloud session's browser build matches 1.63.0 | A session image with a newer browser build |
| `@types/node` | 22.20.7 | 26.6.11 | The runtime is Node 22 | A move to a newer Node runtime |

## Avoid-list exception: `ajv`

The TypeScript library standard lists `ajv` used directly as "avoid", and prefers `zod`.

- **Library and version:** `ajv` 8.20.0 with `ajv-formats` 3.0.1.
- **Why no alternative exists:** the schemas come from `openapi.yaml`, which holds JSON Schema (ADR-0003). `zod` builds schemas in TypeScript and doesn't validate a JSON Schema document. Fastify validates with `ajv` already. `src/validator.ts` only needs a second `ajv` instance, so that bodies skip type coercion.
- **What triggers a re-evaluation:** a Fastify release that sets coercion per request part, or a move away from a contract-first schema source.

## Id case

The contract's `format: uuid` accepts an uppercase UUID. The stores compare ids by case. A `preHandler` hook in `src/ids.ts` lowercases each id before a store reads it (ADR-0030). A new id field in the contract needs a line in that hook too.

## Empty JSON body

A custom parser replaces the Fastify JSON parser. It reads an empty body as no body, and parses any other body as before. A bodyless `DELETE` with `content-type: application/json` succeeds.

## Statuses 413 and 415

Fastify answers 413 for a body over 1 MiB and 415 for a missing or unknown content type. The contract names neither status. The error handler maps both to 400 `VALIDATION_ERROR` with the message "The request cannot be read." (ADR-0030). Every other 4xx from Fastify keeps `BAD_REQUEST`.

## Router errors skip the error handler

Fastify's router raises three errors before any route or hook runs:

- `FST_ERR_BAD_URL` (400) for a broken percent code, such as `/api/v1/categories/%E0%A4%A`.
- `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 100 characters.
- `FST_ERR_ASYNC_CONSTRAINT` (500).

Fastify sends them to the `frameworkErrors` option, not to the error handler. `buildApp` passes each through `toErrorResponse`. The first two get 400 `VALIDATION_ERROR` "The request cannot be read.". The third gets 500 `INTERNAL_ERROR`. These replies come before the auth hook, so a caller with no key gets the 400 too.

## Page numbers skip Ajv coercion

Ajv reads query text with `Number`, so `limit=1e1` reads as 10 and `offset=0x10` reads as 16. A `preValidation` hook in `src/app.ts` runs before that coercion on the four list routes. It runs for GET and for HEAD, since Fastify adds a HEAD route for each GET route and HEAD builds the same list. It calls `pageNumberIssue` in `src/page-numbers.ts`, which passes only decimal digits with a safe whole value. The schema check then applies the contract bounds. A refusal gets 400 `VALIDATION_ERROR` with one detail for `limit` or `offset`. The detail never holds the raw value (ADR-0034).

## Batch size in bytes

AWS refuses a `PutEvents` call over 256 KB. `entrySize` in `src/events/outbox.ts` counts each entry as the UTF-8 bytes of `Source`, `DetailType`, and `Detail`, plus 14 for the time. That rule is assumption A-001 of feature 0000047. A real bus may count more. A refused batch then retries, and the Mac bus check shows the gap.

## An oversized event drops as it arrives

`enqueue` counts the entry with `entrySize` after the publish span starts. An entry over 262,144 bytes can never send, so the outbox drops it at once. It logs `event dropped, entry over 262144 bytes` with `eventId`, `eventType`, and `size`, and ends the span with error status. The event never reaches a partner. Only that log line records it (ADR-0034).

## At-least-once event delivery

The drainer sends each event at least once (ADR-0010). A consumer can see one event twice. This happens when `PutEvents` accepts an entry but the response fails, or when a retry follows a thrown call that reached the bus. Every event carries a new UUID in `Detail.id`. A consumer drops a repeat by that `id`. The dispatcher in roadmap row 4 must drop repeats this way.

## The SDK makes one attempt

`src/events/client.ts` sets `maxAttempts: 1` on the EventBridge client (ADR-0011). The SDK default of 3 attempts would stack on the drainer retries. The drainer owns every retry, with backoff from 200 ms and a 5 s timeout for each call. A change to the retry count belongs in the drainer.

## A retried entry may arrive late

The queue keeps write order, and a retry goes back to the head. But a partial failure retries only the failed entries, so the entries after them may reach the bus first. EventBridge keeps no order between calls either. Each event carries its record write time in `occurredAt`, so a consumer that needs order sorts by that field (ADR-0035). Two writes in the same millisecond can carry the same time (0000049 R-002).

## The outbox file survives a crash, not a power loss

`core-api` appends each event to `EVENT_OUTBOX_FILE` before it answers, with no disk sync (ADR-0048). The operating system holds the line, so a `SIGKILL` loses nothing. A power loss can lose the last lines.

- A crash between a `PutEvents` call and its done line sends those events again. A consumer drops a repeat by `Detail.id`.
- The products and orders stay in memory (ADR-0004). After a restart, an event can name a record that `core-api` no longer holds.
- The file must sit on a disk that outlives the process. A container needs a volume for it.

## A socket guards the outbox file

`core-api` listens on a Unix socket named `.outbox-{hash}.sock` beside the file. A second process on the same file finds the socket and stops. The guard works for processes that share the folder of the socket on one host.

- The folder must allow sockets. Some network drives and Docker Desktop folder mounts do not, so use a Docker volume there. `EVENT_OUTBOX_GUARD_FOLDER` moves the socket to another folder, for a file on Amazon EFS (ADR-0062).
- A crash leaves the socket file. The next start replaces it, and waits 100 ms to see that no other start did the same.

## A damaged outbox file leaves a copy

A start that finds a damaged line copies the file to `{path}.damaged-{epoch ms}`. The copy can hold customer names and emails, and `core-api` never deletes it. Read it, then delete it. That start needs free disk space for the copy. A start with no damaged line needs none.

## A slow bus gets repeats

A call that passes 5 s counts as failed, so its events go again. If the bus accepts them but answers late each time, the same events repeat about every 35 s until it recovers. A consumer drops each repeat by `Detail.id`.

## A missing bus blocks the queue

A call that fails as a whole uses up no try, so a wrong bus name or a missing permission holds every event. Each failed call logs `event bus call failed, events wait` with the error name, at most 30 s apart. Repair the bus, and the queue drains by itself. Past 10,000 events, the oldest one drops.

## The publish span covers the outbox wait

The publish span starts when the route enqueues the event, not when `PutEvents` runs. Its length is the time in the outbox plus the call. A retried entry keeps the header of its first try, so every try stays in one trace.

## A JSON body must be UTF-8

The JSON parser reads the body as bytes and decodes it with a strict UTF-8 decoder (ADR-0040). A loose decoder would turn a Latin-1 letter into U+FFFD and store the changed text. The parser accepts no `charset` parameter, `utf-8`, and `utf8`, in any case. It strips quotes from the value first. Any other charset and any bad byte run get 400 `VALIDATION_ERROR`. A client that sends a valid charset name in another spelling, such as `UTF_8`, gets 400 too (R-003).

## An unknown route gets 404 before the body parser

An `onRequest` hook answers 404 `NOT_FOUND` for a request that matches no route. It sits after the key hook, so an unknown path under `/api/v1/` with no valid key still gets 401 (R-005). The body parser never runs, so a bad body on an unknown route gets 404, not 400.

## PORT and HOST follow the shared rules

`src/settings.ts` reads `PORT` and `HOST` as the other services do (ADR-0040). An empty `PORT` means 3000, so `PORT=` never gives a random port. `PORT=0` stops the start (R-004). An empty `HOST` means `127.0.0.1` (ADR-0023). `HOST` takes an IP address or a host name, so a value like `user:pw@127.0.0.1` stops the start. A listen fault prints its call and code, not its message, which holds the address (0000050 S-003). The key check still runs first, so a start with no key names `CORE_API_KEYS` whatever `PORT` holds.

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039, ADR-0043). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

## A bad chunk can follow an early 404

The 404 for an unknown route goes out before the service reads the body. If that body then holds a bad chunk, Node's parser fails and a raw 400 follows on the same socket. The socket then closes. A client that pairs replies with requests needs to stop at the first one.

## A stop closes idle sockets

`src/stop-rule.ts` holds the stop rule (ADR-0041). Each of the six services keeps its own copy, so a change needs the same edit in all six. By default, a stop closes a keep-alive socket only if it is idle when the stop starts. It then waits for a socket that sent nothing, or one whose last reply kept it alive. The rule closes every socket once no request has been open for 250 ms. It closes every socket after 8 s, whatever it carries. A request that never ends its body holds a stop for those 8 s.

`return503OnClosing` is `false`, because no contract lists 503. `HOST=localhost` can bind a second address. A stop can cut a reply in flight on that one (0000051 R-013).

## The uuid format takes plain ids only

`ajv-formats` 3.0.1 also accepts a `urn:uuid:` prefix. The stores compare plain ids, so a prefixed filter used to return 200 with no rows. `createAjv` in `src/validator.ts` registers its own `uuid` format after `addFormats` (ADR-0043). `api-events` holds the same pattern, so a change needs both edits.

## The limiter is one of four copies

`src/rate-limit.ts` is the same file in `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0045). A `core-api` unit test fails when the copies differ, so a change needs the same edit in all four. The store tracks 10,000 callers for each limit. A flood of more callers pushes the oldest one out, blocked or not.

The same file reads `TRUSTED_PROXY_ADDRESSES` (ADR-0060). When a listed proxy sends the request, the service reads `X-Forwarded-For` from the right. The first address outside the list is the caller. A trusted range that also holds callers lets them forge an address, so list the balancer subnets only.

By default, Fastify logs the host that `X-Forwarded-Host` names when a trusted proxy sends it. `requestLogEntry` in `src/app.ts` replaces that entry and logs the `Host` header that arrived.

## TLS is one of six copies

`src/tls.ts` is the same file in all six services, and a `core-api` test compares them (ADR-0047). `HOST=localhost` can bind two addresses, and `SIGHUP` renews the certificate of the first one only. The stop rule misses a silent socket on the second one. With TLS on, closing the terminal does not stop the service, because `SIGHUP` means reload. A socket that never finishes its handshake counts as a silent socket, so a stop closes it.

## An owned route needs the caller

`src/keys.ts` keeps the caller of each request. `visible` hides a record of another partner, and `partnerScope` limits a list. A route that reads a customer or an order must use one of them. `callerOf` throws if the key check never ran, so such a route gives 500 and no record.

A write route outside `customers` and `orders` refuses a partner key with 403 until `OWNED_ROUTES` in `src/auth.ts` names it.

## An order counts for ever

No route deletes an order. A partner at its order limit can place no more until the operator raises `PARTNER_RECORD_LIMIT` or restarts. A restart clears every store (ADR-0004).
