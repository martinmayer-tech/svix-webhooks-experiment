# Design - 0000065-endpoint-control

## Feature
- Problem: a partner with a moved receiver, a leaked secret, or a disabled endpoint must delete the endpoint and register it again.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000065-endpoint-control
- Version: 0.23.0, a minor bump from 0.22.0. `partner-portal` and `end-to-end` move to 0.23.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I change the URL, description, and event types of an endpoint, so that I move my receiver with no new registration.
  - US-002: As a partner, I replace the signing secret, so that a leaked secret stops being useful and no delivery fails.
  - US-003: As a partner, I turn a disabled endpoint back on, so that its webhooks start again.
  - US-004: As a partner, I do all of this on the portal page, so that I need no API client.
  - US-005: As an operator, I see a partner rotate a secret and move a receiver with no lost event.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency and no database. The portal never returns a stored auth secret.
- Integrations: three more Svix operations in the portal.

## Architecture Layer
- Latency target: no change.
- Availability target: no change. A Svix fault gives 502, as on the other routes.
- Scalability target: ten rotations for each endpoint in 24 hours, which is the Svix limit.
- Security: the partner id comes from the token only. A new URL passes the same host check as a registration. A URL change on an endpoint with auth needs the auth again, so a stolen token cannot send a stored secret elsewhere.
- Data privacy: no log line holds a URL, a secret, or a header value.
- Observability: no change.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- `PATCH /v1/endpoints/{endpointId}` takes `url`, `description`, `eventTypes`, and `auth`. Each is optional, and one must be there.
- `POST /v1/endpoints/{endpointId}/secret/rotate` gives the new secret. Svix signs with both for 24 hours.
- `POST /v1/endpoints/{endpointId}/enable` checks the stored URL and the auth header, and then turns the endpoint on.
- The port gains `updateEndpoint`, `rotateEndpointSecret`, and `getEndpointHeaderNames`.
- Data ownership: Svix owns endpoints, headers, and secrets. The portal keeps nothing.
- Dependency order: the three calls, then the page, then the whole system, then docs.

## Component Paths
- src/partner-portal/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The five stories above.
- Out: a partner that turns its own endpoint off, and a secret that the partner chooses.
- Deferred: events that Svix published while an endpoint was off.

## Assumptions
- Svix signs with the old key for 24 hours after a rotation. Impact if wrong: a slow partner refuses deliveries.

## Risks
- A stolen partner token moves an endpoint and reads later events. Likelihood low, impact high. The operator can reissue the token, and the stored auth secret stays hidden.
- A partner believes that events of the time off arrive later. Likelihood medium, impact medium. The page says that they do not.

## Dependencies
- Upstream: endpoint auth (ADR-0018), the host check (ADR-0050), and the disabled mark (0000062).
- Downstream: row 27 documents these calls for partners.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2401 - change-endpoint | ravintio-implement | One route and one body check |
| REQ-2402 - rotate-secret | ravintio-implement | One route |
| REQ-2403 - turn-on | ravintio-implement | One route and two checks |
| REQ-2404 - portal-page | ravintio-implement | One form mode and three buttons |
| REQ-2405 - no-lost-event | ravintio-implement | One end-to-end spec |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 11:16 AM UTC
