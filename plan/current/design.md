# Design - 0000022-partner-portal

## Feature
- Problem: partners have no way to register webhook endpoints, so no partner receives the webhooks that the dispatcher sends.
- Adoption mode: standard-iterative. Signal: three components in `src/` beside four archives.
- Feature ID: 0000022-partner-portal
- Version: 0.5.0, a minor bump from 0.4.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I create a partner and hand over a one-time token, so that the partner can manage their own endpoints.
  - US-002: As a partner, I call the portal with my token, so that I see only my own endpoints.
  - US-003: As a partner, I register an endpoint with None, Bearer, API key, or Basic auth, so that my receiver can check each call.
  - US-004: As a partner, I list, read, change the auth of, and delete my endpoints, so that I keep them current.
  - US-005: As a partner, I use a web page for these tasks, so that I need no API client.
- Acceptance criteria confirmed: 10 (AC-1 to AC-10 in `feature-brief.md`)
- Constraints: no database besides Svix's. Svix ignores `headers` on endpoint create. Svix blocks private delivery targets by default.
- Integrations: Svix server through the `svix` SDK 2.11.2.

## Architecture Layer
- Latency target: p95 under 500 ms per endpoint registration, over 20 registrations.
- Availability target: not constrained. The system is a local proof.
- Scalability target: not constrained. The system is a local proof.
- Security:
  - Operator auth: `Authorization: Bearer {PORTAL_OPERATOR_TOKEN}`. The token comes from the environment and holds at least 32 characters.
  - Partner auth: `Authorization: Bearer pp.{partnerId}.{secret}`. The secret is 32 random bytes in base64url.
  - Svix application metadata `tokenSha256` holds the SHA-256 hex of the full partner token. The portal compares digests with `timingSafeEqual`.
  - A partner token reaches only its own application. The portal reads each endpoint through the partner's application id.
  - Auth secrets are write-only. Svix masks `Authorization` and custom key headers. The portal returns none of them.
  - Logs hold request ids, routes, and status codes. Logs never hold a header value, a token, or a body.
  - The page sends `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'` and `X-Content-Type-Options: nosniff`.
  - Data class: partner names and endpoint URLs are internal. Auth secrets and tokens are secret.
- Data privacy: no personal data. Partner names are company names.
- Observability: Fastify request logs with secrets redacted. Roadmap row 7 adds tracing.
- Cost boundary: two to three Svix calls per portal call.

## Engineering Layer
- Stack: no change from ADR-0002, ADR-0006, and ADR-0015. No new dependency beyond the workspace ones.
- Components:
  - `partner-portal` at `src/partner-portal/`: a new Fastify service on port 3200 with `openapi.yaml`, routes, and the page.
  - `api-events`: supplies `EVENT_TYPES` for the filter. No change.
  - `webhook-dispatcher` and `core-api`: no change.
- Data ownership:
  - `partner-portal` owns the partner applications in Svix and their endpoints and headers. It writes them only through the Svix API.
  - `webhook-dispatcher` lists application ids and creates messages. It never writes an application.
- Routes:

| Method and path | Caller | Result |
|-----------------|--------|--------|
| `GET /health` | anyone | 200 `{ "status": "ok" }` |
| `GET /` | anyone | The portal page |
| `GET /app.js` | anyone | The page script |
| `GET /openapi.yaml` | anyone | The contract |
| `POST /v1/partners` | operator | 201 with `id`, `name`, `createdAt`, and `token` |
| `GET /v1/partners` | operator | 200 with partners, no token or hash |
| `POST /v1/partners/{partnerId}/token` | operator | 200 with a new token. The old one stops working |
| `GET /v1/event-types` | partner | 200 with the 11 type names |
| `POST /v1/endpoints` | partner | 201 with the endpoint view |
| `GET /v1/endpoints` | partner | 200 with endpoint views |
| `GET /v1/endpoints/{endpointId}` | partner | 200 with the endpoint view, or 404 |
| `PUT /v1/endpoints/{endpointId}/auth` | partner | 200 with the endpoint view |
| `GET /v1/endpoints/{endpointId}/secret` | partner | 200 with the Svix signing secret |
| `DELETE /v1/endpoints/{endpointId}` | partner | 204 |

- Endpoint view: `id`, `url`, `description`, `eventTypes`, `auth`, and `createdAt`. `auth` holds `type`, plus `headerName` for `apiKey` and `username` for `basic`.
- Auth options:

| `auth.type` | Body fields | Svix header |
|-------------|-------------|-------------|
| `none` | none | none |
| `bearer` | `token` | `Authorization: Bearer {token}` |
| `apiKey` | `headerName` (default `X-API-Key`), `key` | `{headerName}: {key}` |
| `basic` | `username`, `password` | `Authorization: Basic {base64(username:password)}` |

- Svix endpoint metadata holds `authType`, `headerName`, and `username`. It never holds a secret.
- Validation:
  - `url`: absolute, at most 2048 characters, with no user name or password. `https` always. `http` only when `PORTAL_ALLOW_HTTP` is `true`.
  - `eventTypes`: optional, unique, each one of the 11 types.
  - Secret values: 1 to 512 visible ASCII characters with no spaces.
  - `username`: 1 to 128 visible ASCII characters, no colon.
  - `headerName`: letters, digits, and hyphens, 1 to 64 characters, starting with a letter. Reserved names get 400. The list covers `Authorization`, `Content-Type`, `Content-Length`, `Host`, `User-Agent`, and the hop-by-hop headers. It also covers the `svix-`, `x-svix-`, `webhook-`, and `x-amz-` prefixes.
- Errors use the `core-api` envelope: `{ "error": { "code", "message", "details" } }`. A Svix failure gets 502 `UPSTREAM_ERROR` with a fixed message.
- Write order on create: when the auth needs headers, create the endpoint disabled, set its headers, then enable it. If the header write or the enable fails, the portal deletes the endpoint and returns 502. A failed delete still leaves the endpoint disabled. No endpoint then delivers without its auth. The portal creates an endpoint with auth `none` enabled.
- Settings:

| Variable | Values | Default |
|----------|--------|---------|
| `SVIX_SERVER_URL` | a URL | required |
| `SVIX_AUTH_TOKEN` | a Svix token | required |
| `PORTAL_OPERATOR_TOKEN` | 32 or more characters | required |
| `PORTAL_ALLOW_HTTP` | `true` or `false` | `false` |
| `PORT` | a port | `3200` |
| `HOST` | an address | `127.0.0.1` |

- Deployment: one local Node process beside the Svix server. CI runs Svix on the host network with `SVIX_WHITELIST_SUBNETS` set to loopback, so a test receiver gets deliveries.
- API versioning: the `/v1/` path prefix.

## Component Paths
- src/partner-portal/
- src/README.md
- docs/
- .github/workflows/
- src/webhook-dispatcher/deploy/compose.yaml
- product.yml
- package.json
- package-lock.json

## Scope
- In: the portal service, its contract and page, system and browser tests, the CI change, and the Mac guide steps.
- Out: the receiver, BFF, and site, tracing, partner self sign-up, and rate limiting.
- Deferred: nothing deferred.

## Assumptions
- Svix masks only `Authorization` and `X-Api-Key` on read. A P2 probe showed a custom key header such as `X-Partner-Key` unmasked. The portal never returns it. A Svix token holder can read it.
- Svix sends stored headers with each delivery. Impact if wrong: AC-7 fails, and the auth options need another carrier.

## Risks
- A partner token leaks through a log line. Likelihood low, impact high. Log redaction and a unit test cover it.
- CI cannot reach the test receiver from the Svix container. Likelihood medium, impact medium. Svix runs on the host network.
- A header write fails after the endpoint create. Likelihood low, impact medium. The portal deletes the endpoint.
- Partner listing grows with all Svix applications. Likelihood low, impact low. Accepted for a proof.

## Dependencies
- Upstream: Svix server and the event types that the dispatcher registers.
- Downstream: row 6 builds the receiver that checks these auth headers.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-401 - portal-settings-and-health | ravintio-implement | Start-up settings and their errors |
| REQ-402 - partner-onboarding | ravintio-implement | Token issue and hashing need unit tests |
| REQ-403 - partner-auth | ravintio-implement | Constant-time checks and isolation need unit tests |
| REQ-404 - endpoint-registration | ravintio-implement | Auth mapping and validation need unit tests |
| REQ-405 - portal-page | ravintio-implement | A static page with a strict policy |
| REQ-406 - system-portal-flow | ravintio-implement | A real Svix server, a local receiver, and Playwright tests |
| REQ-407 - mac-portal-check | ravintio-implement | A doc update |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 12 Dec 2026 @ 09:32 AM UTC
