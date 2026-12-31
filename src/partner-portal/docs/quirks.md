# partner-portal: quirks

## Svix ignores headers on create

Svix server v1.105.0 drops `headers` in an endpoint create call. The portal sets them with `PUT .../headers/` after the create (ADR-0018). A system test checks that the stored header reaches the receiver.

## Svix hides Authorization and X-Api-Key on read

A read lists `Authorization` and `X-Api-Key` under `sensitive` with no value. The portal never reads header values back. It keeps the auth type, header name, and username in endpoint metadata, so a read can show them. The portal returns no header value, whether Svix masks it or not.

## Svix masks only two header names

A probe of Svix v1.105.0 showed that it masks only `Authorization` and `X-Api-Key` as sensitive. Svix leaves a custom key header, such as `X-Partner-Key`, in plain text. The Svix API returns its value to a holder of the Svix token. The portal never returns it. The Svix token stays an operator secret (R-009).

## Svix refuses some header names

Svix v1.105.0 refuses `Transfer-Encoding`, `Proxy-Authorization`, `Keep-Alive`, `TE`, `Upgrade`, `Content-Type`, `Content-Length`, `User-Agent`, and `X-Amz-*` headers. A probe of about 100 names found nine more: `Age`, `Cache-Control`, `Content-Encoding`, `Content-Language`, `Content-Location`, `Expires`, `Pragma`, `Proxy-Authenticate`, and `Warning`. It also found the `X-Amzn-*` prefix (ADR-0036).

The portal returns 400 for all of these names. It also returns 400 for `Connection`, `Trailer`, `Host`, and the `svix-`, `x-svix-`, and `webhook-` prefixes. The same goes for `Proxy-Connection`, `Http2-Settings`, `Max-Forwards`, and `Expect`. That way the partner gets a clear error and not a 502. A proxy may drop or act on those four, so a delivery could lose its auth header or draw a 417 (S-006). A name outside the probe list can still get 502 (0000049 A-001).

## The portal rejects credentials in a URL

A URL that holds a user name or password gets 400 that names `url`. A partner sets auth through the `auth` field, so the URL never carries a secret.

## The portal returns the normalised URL

The portal stores `url.href` from the URL parser. A reply can differ from the text the partner sent. The host turns lowercase, and a bare host gains a trailing `/`. The parser strips or rewrites whitespace, control characters, and backslashes, so the portal refuses that text before it parses. `https:hooks.example` parses as a valid URL, so the portal also needs the `https://` start check. The parser percent-encodes non-ASCII text, so `é` becomes `%C3%A9` and the href can outgrow the raw text. The portal checks the 2048 cap on the raw text and again on the href.

## The Bearer scheme is case-insensitive

The portal accepts `bearer`, `Bearer`, and `BEARER` in the `Authorization` header (RFC 9110).

## A Svix fault logs two fields

A Svix fault logs one error line, `webhook service call failed`, with the operation name and the Svix status code only. The line holds no Svix message, header, or body. The SDK reports a timeout with a legacy `code` number that is no HTTP status, so `svixStatus` takes only 100 to 599.

## Svix blocks private delivery addresses

Svix refuses to deliver to loopback and private addresses unless `SVIX_WHITELIST_SUBNETS` allows them. Tests set it to loopback. The Mac guide sets it to the address of `host.docker.internal`, because a Compose container has its own loopback. Both settings are test-only. Production keeps the Svix default (ADR-0019, R-006).

## The portal looks each host name up

`isPrivateHost` in `src/private-hosts.ts` tests the text of the parsed `URL.hostname` against the ranges of ADR-0033. The parser folds hex, whole-number, octal, and short IPv4 forms first, so one check covers them all. `isPublicHost` in `src/host-lookup.ts` then asks DNS for a name (ADR-0050).

- The lookup asks the DNS servers of the host. It reads neither `/etc/hosts` nor the search domains, so a name that only those know gets 400.
- A DNS server that fails on AAAA queries blocks its name, although the A record is public. The partner has to fix that server.
- A name can change its address after the check. Svix tests the address again at each send (R-001).
- The portal does not check an endpoint again that it stored before version 0.20.0. Svix refuses a private address there too.

## The portal refuses translation prefixes whole

NAT64 (`64:ff9b::/96`, `64:ff9b:1::/48`), 6to4 (`2002::/16`), Teredo (`2001::/32`), and SIIT (`::ffff:0:0:0/96`) addresses carry an IPv4 address inside. On a network with a translator, `[64:ff9b::7f00:1]` reaches `127.0.0.1`. The portal refuses each prefix whole and does not decode the IPv4 part, because no real webhook target lives there (ADR-0033). Teredo hides its client address under an XOR, so a decode would add code for no gain.

## The check strips every final dot

`URL.hostname` keeps final dots, so `localhost..` and `127.0.0.1..` reach the check as written. `isPrivateHost` strips every final dot before the name and IPv4 tests.

## Two switches serve local runs

`PORTAL_ALLOW_HTTP=true` opens `http` URLs. `PORTAL_ALLOW_PRIVATE_HOSTS=true` opens private hosts and skips the DNS check (ADR-0050). A local run that registers a loopback receiver sets both. Production keeps both off.

## Lengths count code points

JSON Schema `maxLength` counts code points, but a JavaScript string length counts UTF-16 units. The name and description checks use `[...text].length`, so an emoji counts as one character. The URL cap still counts the raw text and the href.

## Router errors skip the error handler

Fastify's router raises `FST_ERR_BAD_URL` (400) for a broken percent code and `FST_ERR_MAX_PARAM_LENGTH` (414) for a path part over 100 characters. These go to the `frameworkErrors` option before any route or hook runs. `sendRouterError` in `src/app.ts` maps them to 400 and 404, and sets `nosniff` itself (ADR-0032).

## A root onSend hook sets nosniff

A root `onSend` hook sets `X-Content-Type-Options: nosniff` on every reply, the page and the 401, 400, 404, 500, and 502 replies included. Fastify skips `onSend` for a router error, so `sendRouterError` still sets the header itself. The page keeps its `Content-Security-Policy` header.

## The request log line holds no caller text

A custom `req` serializer writes the method, the route template, and the client address. It never writes the path, the query, or a header, `Host` included, since a caller can put a secret there (REQ-2107). An unmatched request logs no `url`. Use `reqId` to join the lines of one request.

## Endpoints start disabled until headers land

An endpoint with auth headers starts disabled. The portal writes the headers, then enables it. If either step fails, the portal deletes the endpoint and returns 502. A failed delete leaves the endpoint disabled, so no endpoint delivers without its auth. An endpoint with auth `none` starts enabled.

## An auth change writes metadata first

`PUT .../auth` writes the endpoint metadata, then the headers. The portal can write the old metadata back, but it never holds the old header secrets. So a failed header write restores the old metadata, and the old headers stay in Svix. A metadata write that Svix refuses with a 4xx status leaves both as they were (ADR-0036). After any other failure, Svix may hold the new metadata, so the portal writes the old metadata back (ADR-0042).

If the restore also fails, the view shows the new auth type while Svix still sends the old header. The portal logs `webhook service undo failed` with the operation, the Svix status, and the partner id. The partner can repeat the change (0000049 R-004).

## A failed onboarding deletes the new application

Onboarding creates the Svix application with a pending hash, then writes the token hash. If that write fails, the portal deletes the application and returns 502. A partner with no token hash would show in the list but could never act, and a retry would make a second one (ADR-0036).

If the delete also fails, the portal logs `webhook service undo failed` with the partner id. The pending partner stays listed but holds no valid token (0000049 R-005).

## Svix drops the connection on a bad cursor

Svix v1.105.0 stops the request handler if the `iterator` of an attempt list is not a prefix and 27 characters. The portal would then answer 502. So it takes a `cursor` of exactly that form, and answers 400 to any other.

## A failed manual attempt ends the automatic ones

Svix v1.105.0 makes one attempt for a retry or a replay. If it fails, Svix clears the schedule of that message and never tries it again by itself. A system test pins this.

- A replay during an outage would do this to every failed message. So the portal refuses a replay unless the newest attempt at the endpoint arrived.
- A receiver that takes one event type and fails another can still pass that check. Its failed events then need one more replay.
- The page and the contract warn about a retry. The portal does not refuse one.

## An attempt names no event type

The attempt list of Svix holds a message id and no event type. The portal reads each message of the page once, with no payload, at most 10 at a time for each partner, over all its requests. A page of 50 attempts can cost 50 Svix reads.

## A test event needs the schemas in Svix

Svix makes a test event from the `examples` of the event schema that it holds. The dispatcher registers the schemas at its start. Start it once after an upgrade from a version before 0.22.0, or a test event gets 502.

## A replay that Svix fails still counts

The limit counts a replay before the call to Svix. After a 502, the partner waits up to a minute, because Svix may have started the replay.

## An empty event type list fails

Svix rejects an empty `eventTypes` list. The portal omits the field when the partner sends none, and Svix then delivers every type. The contract requires at least one type when the field is present. A read returns an empty list to mean all types.

## A token has no expiry

A partner token stays valid until the operator reissues it. A reissue overwrites the stored hash, so the old token gets 401.

## One extra Svix read for each partner call

Each partner route reads the application to fetch the token hash (ADR-0017). A partner list reads every Svix application page by page (R-008).

## Declare each route after the tracing plugin

Each route sits in the `withTracing` callback in `src/app.ts`. That keeps `buildApp` synchronous. A route declared outside it keeps the old logger factory, so its `incoming request` line lacks `trace_id` and `span_id`.

## Each Svix call makes one try

`createPortalSvix` builds its `Svix` client with `requestTimeout` 5000 and `numRetries` 0 (ADR-0038). The SDK default of 2 retries gives each try its own timeout, so a hung Svix held a request for about 15 s. With one try, a hung Svix gives 502 `UPSTREAM_ERROR` in about 5 s. A 5xx reply also fails at once. The partner sees 502 and can repeat the call, where an SDK retry might have passed (0000050 R-002). A list that reads several Svix pages makes one bounded call per page. A repeated page iterator, or more than 1000 pages, fails the list with 502 `UPSTREAM_ERROR` (0000050 S-001).

## A lost create reply starts an undo

Svix can apply a create while its reply gets lost, so the portal never learns the id. `createOrUndo` in `src/app.ts` sends a random `uid` with each create and hands a lost one to `src/undo.ts`. Only that request ever sent the value, so the undo can't delete the record of a retry (ADR-0042).

These limits remain:

- Svix can apply the create after the last try, about 15 s after the failure. The leftover then stays, and only the `webhook service create unconfirmed` warning points to it (0000051 R-003). A partner can delete a leftover endpoint in the portal. The portal has no route that deletes a partner.
- The undo lives in memory. A crash during those 15 s logs nothing and leaves the record.
- After a timeout, a leftover can stay listed until a try finds it.

## A disabled endpoint loses events

Svix disables an endpoint after days of failed deliveries. A failed registration can also leave one. The view holds `disabled`, and the page marks it (REQ-2104). The partner turns it on again (ADR-0057). Svix makes no attempt for an event that arrives while the endpoint is off, so no replay finds that event.

A failed registration can leave no auth header. `enableEndpoint` reads the header names from Svix and refuses such an endpoint.

## A change writes headers first

`changeEndpoint` writes the headers before the URL, and `PUT .../auth` writes the metadata before the headers. The orders differ on purpose. If the URL write came first, Svix would send the old secret to the new URL. `PUT .../auth` changes no URL, and the portal can restore metadata but not headers (ADR-0036).

The portal compares a new URL with the stored one as whole text. A new path on the same host also needs the auth again, because partners can share a host.

## Old signing secrets add signatures

Svix signs with each secret of the last 24 hours. After ten rotations, one delivery carries 11 signatures. Svix answers the eleventh rotation with 400 `limit_reached`, and the portal maps that to 409.

## A stop undoes or logs each open create

A client can leave during a create, and the HTTP server then closes while the Svix call still runs. So `createOrUndo` tells the undo runner of each create before the call, and `undos.stop()` in `onClose` finds it (0000051 S-001).

The stop has 1 s. A create gets 500 ms of that to end by itself, and then one delete by its `uid`. An undo that waits for its first try gets that try at once. After a 404, the stop logs `webhook service create unconfirmed`. After any other failure, or with no answer in time, it logs `webhook service undo failed`.

## A two-step change can take 10 s

One Svix call fails after about 5 s. If Svix stops answering in the middle of a change, the undo call waits 5 s as well. An endpoint with auth headers or an auth change then gets its 502 after about 10 s. The 6 s bound of REQ-1402 holds only for a single failed call.

## A reissue keeps a token that works

A reissue makes two metadata writes, so a refused write or a lost reply from Svix leaves a token that works (ADR-0051). `stagedTokenSha256` holds up to 20 hashes, since each reissue whose undo also fails leaves one behind. These limits remain, and another reissue ends each one:

- After a failed second write, the old token may still work. The reply holds `oldTokenRevoked: false`.
- Two reissues at the same time for one partner can void one of the two tokens. The last write wins.
- Svix can apply a write after the portal gave up on it. If a second reissue has ended by then, the late write voids the newer token.
- The portal can stop, or the connection can drop, after the last write. The old token then gets 401, and nobody saw the next one.

## The endpoint lock covers one process

A change reads the endpoint from Svix and then writes to it. Two changes at once could join the URL of one with the secret of the other. So `src/endpoint-lock.ts` runs one change at a time for each endpoint (ADR-0057). Two limits remain:

- The lock lives in one process. Run one portal process only.
- A registration takes the lock after Svix has made the endpoint. A change can run before the registration takes the lock. If the endpoint has auth, it is still off then.

## A JSON body must be UTF-8

The parser reads the body as bytes and decodes it with a strict UTF-8 decoder, as `core-api` does (ADR-0043). A loose decoder would turn a Latin-1 letter into U+FFFD and send the changed text to Svix. An empty body reads as no body. The Fastify checks for `__proto__` and `constructor` keys still run.

## The Svix URL must be plain

The SDK adds each path to the text of `SVIX_SERVER_URL`. A query or a fragment would swallow that path, and `fetch` refuses a user part. So each stops the start (ADR-0043). The portal and the dispatcher drop outer whitespace, as `URL` does.

## Raw HTTP errors get 400 in the envelope

A `clientErrorHandler` in `src/app.ts` answers raw HTTP that Node refuses before routing (ADR-0039, ADR-0043). It writes a fixed 400 `VALIDATION_ERROR` reply with `nosniff` and `Connection: close`. An oversized header gets 400 too, not the Node 431. Node answers a missing `Host` before that handler runs, so the server sets `requireHostHeader` to false. An `onRequest` hook then answers an HTTP/1.1 request with no `Host` with 400. Node also answers two faults before that handler runs (0000050 S-004). A bad `Expect` header gets a bare 417 with no envelope and no `nosniff`. A `CONNECT` request gets a closed socket and no reply.

## A bad chunk can follow an early 404

The 404 for an unknown route goes out before the service reads the body. If that body then holds a bad chunk, Node's parser fails and a raw 400 follows on the same socket. The socket then closes. A client that pairs replies with requests needs to stop at the first one.

## A stop closes idle sockets

`src/stop-rule.ts` holds the stop rule (ADR-0041). Each of the six services keeps its own copy, so a change needs the same edit in all six. By default, a stop closes a keep-alive socket only if it is idle when the stop starts. It then waits for a socket that sent nothing, or one whose last reply kept it alive. The rule closes every socket once no request has been open for 250 ms. It closes every socket after 8 s, whatever it carries. A request that never ends its body holds a stop for those 8 s.

`return503OnClosing` is `false`, because no contract lists 503. `HOST=localhost` can bind a second address. A stop can cut a reply in flight on that one (0000051 R-013).

## The limiter is one of four copies

`src/rate-limit.ts` is the same file in `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` (ADR-0045). A `core-api` unit test fails when the copies differ, so a change needs the same edit in all four. The store tracks 10,000 callers for each limit. A flood of more callers pushes the oldest one out, blocked or not.

The same file reads `TRUSTED_PROXY_ADDRESSES` (ADR-0060). When a listed proxy sends the request, the service reads `X-Forwarded-For` from the right. The first address outside the list is the caller. A trusted range that also holds callers lets them forge an address, so list the balancer subnets only.

The portal counts a wrong partner token after Svix answers. Tries in flight at that moment can pass the limit of 20. The address limit bounds them at 600.

## TLS is one of six copies

`src/tls.ts` is the same file in all six services, and a `core-api` test compares them (ADR-0047). `HOST=localhost` can bind two addresses, and `SIGHUP` renews the certificate of the first one only. The stop rule misses a silent socket on the second one. With TLS on, closing the terminal does not stop the service, because `SIGHUP` means reload. A socket that never finishes its handshake counts as a silent socket, so a stop closes it.

## The portal builds the developer page once, at start

`src/developers.ts` fills `public/developers.html` from the event schemas (ADR-0066). A missing marker, schema example, or sample folder stops the start. An edit needs a restart.

The page states facts of Svix v1.105.0, so check them at each Svix upgrade:

- An answer has 30 seconds (`worker_request_timeout`).
- The waits between tries are 5 seconds, 5 minutes, 30 minutes, 2 hours, 5 hours, 10 hours, and 10 hours (`retry_schedule`).
- Svix turns an endpoint off after 5 days of failures.
- Both secrets sign for 24 hours after a rotation.
- A redirect counts as a failure. A system test checks this one.
