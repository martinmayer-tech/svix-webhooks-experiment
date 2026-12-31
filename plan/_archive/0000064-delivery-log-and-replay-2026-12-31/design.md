# Design - 0000064-delivery-log-and-replay

## Feature
- Problem: a partner cannot see a failed delivery, and cannot send it again.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000064-delivery-log-and-replay
- Version: 0.22.0, a minor bump from 0.21.0. `partner-portal`, `api-events`, and `end-to-end` move to 0.22.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner, I read each delivery attempt and its response, so that I find a failed delivery alone.
  - US-002: As a partner, I send one event again, so that I repair one failed delivery.
  - US-003: As a partner, I send every failed event since a date again, so that I repair an outage in one step.
  - US-004: As a partner, I send a test event to one endpoint, so that I check it before real events arrive.
  - US-005: As a partner, I do all of this on the portal page, so that I need no API client.
  - US-006: As an operator, I see a partner find and repair a failed delivery with no help.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency and no database.
- Integrations: four more Svix operations in the portal.

## Architecture Layer
- Latency target: a page of 20 attempts under 500 ms at p95.
- Availability target: no change. A Svix fault gives 502, as on the other routes.
- Scalability target: one replay a minute for each endpoint.
- Security: the partner id comes from the token only. Each call names that application in Svix.
- Data privacy: the log line of a request never holds a response text.
- Observability: no change.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- `deliveries.ts` joins `partner-portal`. It checks each query and body, and builds each view.
- The port gains five operations: list attempts, read a message, resend, recover, and send an example.
- An attempt names no event type, so the portal reads each message of the page once, at most 10 at a time.
- The portal reads the endpoint first, and refuses a disabled one with 409.
- Data ownership: Svix owns attempts and messages. The portal keeps nothing.
- Dependency order: the delivery calls, then the test event, then the page, then docs.

## Component Paths
- src/partner-portal/
- src/api-events/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The six stories above.
- Out: a replay of events that arrived, and the payload in the log.
- Deferred: an alarm for a failing endpoint.

## Assumptions
- Svix keeps attempts for at least 14 days. Impact if wrong: the log is shorter, and a replay reaches fewer events.

## Risks
- A response text shows a partner what a host inside the network answered. Likelihood low, impact high. The host check and the Svix subnet blocklist stand before each send.
- A partner replays again and again. Likelihood medium, impact low. One replay a minute for each endpoint.

## Dependencies
- Upstream: the portal and its tokens (ADR-0017), and the event schemas (ADR-0009).
- Downstream: row 24 adds control of the endpoint.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2301 - delivery-log | ravintio-implement | One route and one Svix read |
| REQ-2302 - retry | ravintio-implement | One route |
| REQ-2303 - replay | ravintio-implement | One route and one limit |
| REQ-2304 - test-event | ravintio-implement | One route and 11 examples |
| REQ-2305 - portal-page | ravintio-implement | One section of the page |
| REQ-2306 - self-repair | ravintio-implement | One system spec |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 DEC 2026 @ 07:09 AM UTC
