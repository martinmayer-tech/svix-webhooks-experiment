# partner-site: quirks

## A failed detail call shows the error state

A failed `GET /v1/webhooks/{id}` shows `The webhook service is not reachable.` The page then clears the rows, the summary, and the detail. A failed list or summary call does the same. Select **Refresh** to read the page again.

## Loading text shows for list calls only

`Loading webhooks.` shows while the page reads its config or runs a summary or list call. A detail call shows no loading text.

## The older page replaces the rows

**Older page** shows the next 20 rows in place of the rows on show. It does not append them. The page has no button that goes back to a newer page. **Refresh** reads the first page again.

## Refresh keeps the filter

**Refresh** reads the summary and the first page with the event type that the filter holds. It does not reset the filter to `All event types`. The summary always counts every event type.

## The page drops a late reply from an older request

Each list, summary, and detail call has a request number. The page shows a reply only if its request is still the latest of its kind. A slow reply to an older filter or page never overwrites a newer one.

## Receipt times show as raw ISO strings

The **Received** column and **Last received** show the BFF `receivedAt` value as it arrives, such as `2026-01-01T00:00:00.000Z`. The page does not format them for the reader's locale or time zone.

## The page sends credentials 'omit'

Each BFF call sends `credentials: 'omit'`. The browser sends no cookie or auth header to the BFF. The BFF needs none, because it holds the read token server-side (ADR-0023).

## Loopback is the only safe bind

The site has no user sign-in, and neither has the BFF. Keep the default `HOST` (ADR-0023, ADR-0024).

## A malformed URL gets the Fastify default reply

Fastify answers a URL such as `/%zz` with its own 400 reply before any site route runs. That reply lacks `nosniff` and uses the Fastify error shape, not the `core-api` envelope. The reply is JSON, so a browser does not run it. Backlog entry 0000043 holds the fix.

## A request body error gets 404

The site takes no request body. A `POST` with a malformed or empty JSON body raises a Fastify 4xx error before any route runs. The error handler maps any status from 400 to 499 to 404 `NOT_FOUND`, so a body error looks like an unknown route. The malformed URL case above does not reach this handler.

## The request line carries no trace ids

The site turns off Fastify's built-in request lines and writes its own `request completed` line through `app.log`. That line carries no `trace_id` or `span_id`, even with tracing on. Only a line written through `request.log` carries them.

## Declare each route after the tracing plugin

Each route sits in the `withTracing` callback in `src/app.ts`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.
