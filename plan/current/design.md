# Design - 0000023-partner-receiver-bff-site

## Feature
- Problem: no partner service receives a webhook yet, so nothing proves that a partner can check, keep, and read back each delivery.
- Adoption mode: standard-iterative. Signal: four components in `src/` beside five archives.
- Feature ID: 0000023-partner-receiver-bff-site
- Version: 0.6.0, a minor bump from 0.5.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I start the receiver with my endpoint secret and auth option, so that it accepts only my own deliveries.
  - US-002: As a partner, I receive each Svix delivery with its auth header and signature checked, so that no forged call lands in my store.
  - US-003: As a partner, I keep each message once and check its schema, so that retries and bad payloads leave no wrong record.
  - US-004: As a partner, I read stored events with a read token, so that only my BFF reads them.
  - US-005: As a partner, I read events and a summary from the BFF, so that a site can show them.
  - US-006: As a partner, I get a Svix message through my registered endpoint into my receiver and BFF, so that the whole path is proven.
  - US-007: As a partner, I run the receiver and BFF from the Mac guide, so that the cloud gaps get checked.
- Acceptance criteria confirmed: 10 (AC-1 to AC-10 in `feature-brief.md`)
- Constraints: no database besides Svix's. Each partner runs its own receiver and BFF. Svix delivers to loopback only with the CI allowlist.
- Integrations: Svix server deliveries, the `svix` SDK 2.11.2 `Webhook` class, and `api-events` `validateEvent`.

## Architecture Layer
- Latency target: receipt p95 under 50 ms over 200 deliveries. BFF list p95 under 100 ms over 100 calls with 1000 events stored. Delivery delay p95 under 2 s over 20 Svix messages.
- Availability target: not constrained. The system is a local proof.
- Scalability target: the receiver keeps at most `RECEIVER_MAX_EVENTS` events, default 1000. The oldest event leaves first.
- Security:
  - Delivery auth: the receiver checks the header that its `RECEIVER_AUTH_TYPE` names, as ADR-0018 maps it. The compare runs in constant time.
  - Signature: the receiver verifies `svix-id`, `svix-timestamp`, and `svix-signature` over the raw body with `Webhook.verify` and `RECEIVER_SIGNING_SECRET`. The SDK refuses a timestamp more than 5 minutes off.
  - Check order: auth header, then signature, then repeat id, then schema. A failed auth or signature gets 401 with no detail on which check failed.
  - Read API auth: `Authorization: Bearer {RECEIVER_READ_TOKEN}`, at least 32 characters, compared in constant time.
  - BFF auth: none. The BFF binds to loopback by default and holds the read token server-side. It sends no token in a reply. `BFF_ALLOWED_ORIGIN` sets the one CORS origin a site may use.
  - Logs hold request ids, routes, status codes, `svix-id`, and event types. Logs never hold a header value, a secret, a token, or a body.
  - Data class: event payloads are internal. The signing secret, auth values, and read token are secret.
- Data privacy: event payloads hold fake customer names and emails from `core-api`. They stay in memory and never reach a log.
- Observability: Fastify request logs with secrets redacted. Row 8 adds tracing.
- Cost boundary: one receiver call per BFF call.

## Engineering Layer
- Stack: no change from ADR-0002, ADR-0006, and ADR-0015. Backend TypeScript on Node 22 with Fastify 5. No frontend, database, ORM, or IaC. CI on GitHub Actions. Build target: local.
- Components:
  - `partner-receiver` at `src/partner-receiver/`: a Fastify service on port 3300. It checks and keeps deliveries and serves the read API.
  - `partner-bff` at `src/partner-bff/`: a Fastify service on port 3400. It reads the receiver and serves views for a site.
  - `api-events`, `partner-portal`, `webhook-dispatcher`, and `core-api`: no change.
- Dependency order: `api-events` before `partner-receiver`, and `partner-receiver` before `partner-bff`.
- Data ownership:
  - `partner-receiver` owns the received events in memory. Only the receiver writes them.
  - `partner-bff` owns no data. It reads events through the receiver API.
- Receiver routes:

| Method and path | Caller | Result |
|-----------------|--------|--------|
| `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `GET /openapi.yaml` | anyone | The contract |
| `POST /webhooks` | Svix | 204 on a new or repeat message. 401 on bad auth or signature. 400 on a schema break. 413 over 256 KiB |
| `GET /v1/events` | the BFF | 200 with events newest first. Query `limit` 1 to 100, default 20, `cursor`, and `eventType` |
| `GET /v1/events/{id}` | the BFF | 200 with one event, or 404 |

- Stored event: `id` (the `svix-id`), `eventId`, `eventType`, `occurredAt`, `receivedAt`, and `data`.
- BFF routes:

| Method and path | Caller | Result |
|-----------------|--------|--------|
| `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `GET /openapi.yaml` | anyone | The contract |
| `GET /v1/webhooks` | a site | 200 with webhook views. The same query as the receiver list |
| `GET /v1/webhooks/{id}` | a site | 200 with one view, or 404 |
| `GET /v1/summary` | a site | 200 with `total`, a count per event type, and `lastReceivedAt` |

- Webhook view: the stored event plus `resource` (`product`, `category`, `customer`, or `order`), `action`, and `subjectId`.
- BFF errors: a receiver error or a timeout over 2 s gets 502 `UPSTREAM_ERROR` with a fixed message.
- Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`.
- Receiver settings:

| Variable | Values | Default |
|----------|--------|---------|
| `RECEIVER_SIGNING_SECRET` | a `whsec_` secret | required |
| `RECEIVER_AUTH_TYPE` | `none`, `bearer`, `apiKey`, or `basic` | required |
| `RECEIVER_AUTH_TOKEN` | the Bearer token | required for `bearer` |
| `RECEIVER_API_KEY_HEADER` | a header name | `X-API-Key` |
| `RECEIVER_API_KEY` | the key | required for `apiKey` |
| `RECEIVER_BASIC_USERNAME` and `RECEIVER_BASIC_PASSWORD` | the pair | required for `basic` |
| `RECEIVER_READ_TOKEN` | 32 or more characters | required |
| `RECEIVER_MAX_EVENTS` | 1 to 100000 | `1000` |
| `PORT` and `HOST` | a port and an address | `3300` and `127.0.0.1` |

- BFF settings:

| Variable | Values | Default |
|----------|--------|---------|
| `RECEIVER_URL` | a URL | required |
| `RECEIVER_READ_TOKEN` | 32 or more characters | required |
| `BFF_ALLOWED_ORIGIN` | an origin | none, so no CORS header |
| `PORT` and `HOST` | a port and an address | `3400` and `127.0.0.1` |

- Deployment: one receiver and one BFF process per partner beside the Svix server. CI runs Svix on the host network with the loopback allowlist from ADR-0019.
- API versioning: the `/v1/` path prefix. `POST /webhooks` keeps no version, because Svix calls the registered URL.

## Component Paths
- src/partner-receiver/
- src/partner-bff/
- src/README.md
- docs/
- .github/workflows/
- product.yml
- package.json
- package-lock.json

## Scope
- In: the receiver and BFF services, their contracts and docs, unit tests, system tests against Svix, the CI change, and the Mac guide steps.
- Out: the partner site (row 0000041), tracing (row 8), storage beyond memory, and BFF sign-in.
- Deferred: nothing deferred.

## Assumptions
- `Webhook.verify` in SDK 2.11.2 needs the raw body bytes. Impact if wrong: the signature check fails on a parsed body.
- Svix retries after a non-2xx reply. Impact if wrong: the repeat test needs a direct signed resend instead.

## Risks
- A token or secret leaks through a log line. Likelihood low, impact high. Log redaction and a unit test cover it.
- A forged delivery passes the checks. Likelihood low, impact high. Unit tests cover each check and their order.
- An unbounded store exhausts memory. Likelihood medium, impact medium. `RECEIVER_MAX_EVENTS` caps it.
- The BFF has no user auth. Likelihood medium, impact medium. It binds to loopback and allows one CORS origin.
- Svix can't reach the receiver in CI. Likelihood low, impact medium. CI keeps the host network and the loopback allowlist.

## Dependencies
- Upstream: Svix server, `api-events`, and endpoints that `partner-portal` registers.
- Downstream: row 0000041 builds the site on the BFF. Row 8 traces both services.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-501 - receiver-settings-and-health | ravintio-implement | Start-up settings and their errors |
| REQ-502 - verified-receipt | ravintio-implement | Constant-time auth and signature checks need unit tests |
| REQ-503 - repeat-and-schema-checks | ravintio-implement | The repeat store and schema checks need unit tests |
| REQ-504 - event-read-api | ravintio-implement | Paging, filters, and the read token need unit tests |
| REQ-505 - bff-views | ravintio-implement | Views, summary, and upstream faults need unit tests |
| REQ-506 - system-receiver-flow | ravintio-implement | A real Svix server, four receivers, and the BFF |
| REQ-507 - mac-receiver-check | ravintio-implement | A doc update with a guide test |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 13 DEC 2026 @ 03:25 AM UTC
