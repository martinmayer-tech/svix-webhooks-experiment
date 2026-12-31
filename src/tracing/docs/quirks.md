# tracing: quirks

## One delivery makes two traces

Svix carries no caller trace header. So the receiver's `POST /webhooks` span starts its own trace. The event trace runs from the `core-api` request to the dispatcher's Svix call. Both traces carry `event.id`, and the operator joins them by it (ADR-0027).

## The dispatcher records the Svix message id as a span event

One event goes to every Svix application, so one process span can create many Svix messages. Each message id goes on the process span as a `svix message created` event with `svix.message.id`. The attribute is not on the span itself.

## Register the plugin before the routes

Fastify builds a route's request logger from the logger factory in force when the code declares the route. A route declared before `tracingPlugin` keeps the old factory. Its span then starts in `onRequest`, and its `incoming request` line lacks `trace_id` and `span_id`. Later lines still carry them.

`core-api` awaits `app.register(tracingPlugin)` before its routes. The dispatcher, the portal, the receiver, the BFF, and the site declare their routes in a plugin registered after `tracingPlugin`. That keeps each `buildApp` synchronous.

## Each export gives up after 1 s

Each export and the shutdown flush stop after 1 s, so a dead collector never holds a stop. The package drops the spans of that batch. A second `startTracing` with tracing on throws `Tracing has already started in this process.` A call with tracing off never throws for that reason.

## OTLP goes as JSON

The OTLP/HTTP exporter sends OTLP JSON, not protobuf. The collector accepts both. The `test.yaml` exporter also sends JSON with no compression, so the test sink reads it as plain JSON.

## The system spec starts its own children

The REQ-805 spec starts the sink, fake AWS, and the six services itself, not through Playwright `webServer`. `webServer` passes the whole runner environment to each command, and no child may inherit an `AWS_` value. The receiver also needs the endpoint signing secret, which exists only after the spec registers the endpoint.

## TRACE_COLLECTOR_URL stays required

`playwright.config.ts` throws if `TRACE_COLLECTOR_URL` is unset, even though the spec can start its own collector. If nothing answers at that URL, the spec starts the `ravintio-req805-collector` container. This works only when the URL is `http://127.0.0.1:4318`.

## The Svix app list makes its own trace

The dispatcher lists the Svix applications once per batch, before any process span starts. That `fetch` call makes a short root trace of its own under `webhook-dispatcher`. Filter on `service("core-api")` to find event traces.

## The site's request line carries no trace ids

`partner-site` turns off Fastify's built-in request lines and writes its own `request completed` line through `app.log`. That line carries no `trace_id` or `span_id`. Only lines written through `request.log` carry them.

## A caller from outside gets a link, not a shared trace

A partner that sends its own `traceparent` finds another trace id in the service. The server span links to the trace of the partner (ADR-0064). A proxy on the same host must send `X-Forwarded-For` or `Forwarded`, or its callers look local.

## An unreadable URL has no span

A URL that the router cannot decode gets 400 before any hook runs. It reaches no route, and no span records it.
