# partner-site: quirks

## A failed detail call shows the error state

A failed `GET /v1/webhooks/{id}` shows `The webhook service is not reachable.` The page then clears the rows, the summary, and the detail. A failed list or summary call does the same. A summary or detail failure counts only while no newer list request has started (REQ-1507). So a late failure never clears a newer list. The error state moves every request counter on, so the page drops the reply of each open request (REQ-1404). Select **Refresh** to read the page again.

## A late summary failure leaves the old numbers

When the page drops a late summary failure, it shows no error. The old numbers stay on show until the next **Refresh**. On a first load, the summary stays blank (REQ-1507).

## Each fetch ends after 10 s

`readJson` in `public/app.js` gives each fetch an `AbortController` and a 10 s timer. The timer runs until the body ends, so a stalled body fails too. The page then shows the same error text as for any other fault (REQ-1507).

## Refresh retries the config

If `/config.json` fails, the filter holds only `All event types` and **Older page** stays hidden. The page adds their listeners after a config load succeeds. **Refresh** loads the config again and then the page. A click during a config load adds nothing (REQ-1507).

## Loading text shows for list calls only

`Loading webhooks.` shows while the page reads its config or runs a summary or list call. A detail call shows no loading text.

## The older page replaces the rows

**Older page** shows the next 20 rows in place of the rows on show. It does not append them. The page has no button that goes back to a newer page. **Refresh** reads the first page again.

## Refresh keeps the filter

**Refresh** reads the summary and the first page with the event type that the filter holds. It does not reset the filter to `All event types`. The summary always counts every event type.

## The page drops a late reply from an older request

Each list, summary, and detail call has a request number. The page shows a reply only if its request is still the latest of its kind. A slow reply to an older filter or page never overwrites a newer one. The summary reply and the list reply count apart, so a failed older list never clears a newer list (REQ-1404). A late detail reply never opens the detail after an error state.

## Receipt times show as raw ISO strings

The **Received** column and **Last received** show the BFF `receivedAt` value as it arrives, such as `2026-01-01T00:00:00.000Z`. The page does not format them for the reader's locale or time zone.

## The page sends credentials 'omit'

Each BFF call sends `credentials: 'omit'`, so the browser sends no cookie. The script adds the sign-in token itself (ADR-0046).

## A reload signs the page out

The page holds the token in memory only. A reload or a new tab asks for it again.

## One wrong sign-in counts as two failures

A sign-in reads the summary and the list at once. A wrong token fails both, so 10 wrong tries in a minute reach the BFF limit of 20.

## A malformed URL gets 404

Fastify's router raises a URL such as `/%zz` or `/%E0%A4%A` before any route or hook runs. It sends that error to the `frameworkErrors` option, not to the error handler. The site answers it there with 404 `NOT_FOUND` in the `core-api` envelope and sets `nosniff` itself, because the `onSend` hook does not run. It logs no error line.

## A request body error gets 404

The site takes no request body. A `POST` with a malformed or empty JSON body raises a Fastify 4xx error before any route runs. The error handler maps any status from 400 to 499 to 404 `NOT_FOUND`, so a body error looks like an unknown route. The malformed URL case above goes through `frameworkErrors` instead.

## The request line carries no trace ids

The site turns off Fastify's built-in request lines and writes its own `request completed` line through `app.log`. That line carries no `trace_id` or `span_id`, even with tracing on. Only a line written through `request.log` carries them.

## Declare each route after the tracing plugin

Each route sits in the `withTracing` callback in `src/app.ts`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. HTTP/1.0 needs no `Host`, so the server serves that request. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

## A stop closes idle sockets

`src/stop-rule.ts` holds the stop rule (ADR-0041). Each of the six services keeps its own copy, so a change needs the same edit in all six. By default, a stop closes a keep-alive socket only if it is idle when the stop starts. It then waits for a socket that sent nothing, or one whose last reply kept it alive. The rule closes every socket once no request has been open for 250 ms. It closes every socket after 8 s, whatever it carries. A request that never ends its body holds a stop for those 8 s.

`return503OnClosing` is `false`, because no contract lists 503. `HOST=localhost` can bind a second address. A stop can cut a reply in flight on that one (0000051 R-013).

## TLS is one of six copies

`src/tls.ts` is the same file in all six services, and a `core-api` test compares them (ADR-0047). `HOST=localhost` can bind two addresses, and `SIGHUP` renews the certificate of the first one only. The stop rule misses a silent socket on the second one. With TLS on, closing the terminal does not stop the service, because `SIGHUP` means reload. A socket that never finishes its handshake counts as a silent socket, so a stop closes it.
