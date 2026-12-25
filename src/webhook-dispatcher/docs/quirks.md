# webhook-dispatcher: quirks

## Delivery is at least once

SQS can return a message twice, and a failed send keeps it on the queue. Svix refuses a repeat `eventId` in the same application with 409. The sender counts that 409 as sent, so a repeat never creates a second webhook (ADR-0014).

## The SDK has no `eventType.update`

The `svix` 2.11.2 SDK has `eventType.upsert` but no `eventType.update`. The registry calls `create` first. On a 409 it calls `upsert` with the same body.

## Each Svix call makes one try

The `Svix` client takes `requestTimeout` in milliseconds and `numRetries`. The dispatcher sets 5000 and 0 (ADR-0038). The SDK default of 2 retries gives each try its own timeout. With `requestTimeout` alone, a Svix server that does not respond still stalled the poll loop for about 15 s. With one try, a hung call fails in about 5 s. A failed send keeps its queue message, so SQS redelivery replaces the SDK retries. A brief Svix fault then delays a delivery by one visibility timeout (0000050 R-001). The 5 s bound holds per call, not per list. A repeated page iterator, or more than 1000 pages, fails the list. The poll loop then never spins on it (0000050 S-001).

## An unknown route gets 404 before the body parser

An `onRequest` hook in the routes scope answers 404 `NOT_FOUND` for a request that matches no route. The body parser never runs, so a bad JSON body, a 2 MB body, or an unknown content type there gets 404. `POST /health` has no route, so it gets 404 with a bad body too (REQ-1403). The hook sits after the tracing plugin.

## The fake AWS server skips signature checks

`tests/system/fake-aws.ts` ignores the SigV4 signature, so the SDKs sign with dummy keys. The fake uses a 2 s visibility timeout so that a failed message returns quickly. A real queue uses its own visibility timeout, so only the Mac check proves that behaviour.

## One application list for each batch

The sender lists every Svix application once per batch (R-007). It then sends with at most 8 calls in flight. A one-at-a-time loop let the delay grow with each partner, and an unbounded burst overloaded Svix. A later row can cache the list.

## The Svix message id is a span event

One event goes to every application, so one process span can create many Svix messages. Each message id goes on the process span as a `svix message created` event with `svix.message.id`. The process span has no `svix.message.id` attribute.

## The application list makes its own trace

`GET /api/v1/app/` runs once per batch, before any process span starts. Its client span starts a short root trace of its own. In CloudWatch, filter on `service("core-api")` to find the event traces.

## Router errors skip the error handler

Fastify's router raises `FST_ERR_BAD_URL` (400) for a broken percent code and `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 100 characters. These go to the `frameworkErrors` option before any route or hook runs. `sendRouterError` in `src/app.ts` maps the 400 to 400 `VALIDATION_ERROR`, and every other router error to 404 `NOT_FOUND`. It sets `nosniff` itself, since the `onSend` hook never runs there (ADR-0032).

## A router error starts no server span

Fastify builds the logger for a router error with its default factory, not the tracing factory. So a router error starts no server span. This is a known gap.

## The request log line names the route template

A custom `req` serializer writes the method, the route template, the host name, and the client address. It never writes the raw path or the query. An unmatched request, such as a router error or an unknown path, logs no url (REQ-1204).

## Declare each route after the tracing plugin

Each route sits in the plugin that `buildApp` registers after `tracingPlugin`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.
