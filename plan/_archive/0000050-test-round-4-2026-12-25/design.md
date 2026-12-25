# Design - 0000050-test-round-4

## Feature
- Problem: round 4 of the test rounds found nine edge-case bugs in six components. `core-api` alters text and can bind every interface. A hung Svix call stalls for 15 s. The site can show stale replies.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside thirteen archives.
- Feature ID: 0000050-test-round-4
- Version: 0.13.0, a minor bump from 0.12.0. Six components move to 0.13.0. The `max-component-version` policy then derives 0.13.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I trust that `core-api` refuses unreadable text, binds to loopback by default, and names a bad setting.
  - US-002: As an operator, I see a hung Svix call fail within about 5 s.
  - US-003: As an operator, I see the dispatcher answer 404 for unknown routes and keep polling after any receive error.
  - US-004: As a partner, I never see a stale reply overwrite a newer page state.
  - US-005: As a client, I get each service's own envelope and `nosniff` for malformed raw HTTP.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no database besides Svix's. No contract gains a field or a route.
- Integrations: the Svix calls of the dispatcher and the portal.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms, as NFR-001 sets. A Svix call takes at most 5 s.
- Availability target: not constrained. SQS redelivery covers a failed dispatch.
- Scalability target: not constrained.
- Security:
  - Auth: no change.
  - `core-api` binds to loopback for an empty `HOST`, as ADR-0023 sets.
  - Raw HTTP errors carry `nosniff` and never echo the request.
  - Data class: no change.
- Data privacy: no change.
- Observability: a bad `core-api` setting logs one line. A non-Error receive failure logs one line.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. No new dependency. No database, ORM, or IaC. Build target: local.
- Fixes by component:
  - `core-api`:
    - A1: the JSON parser refuses a charset other than UTF-8, and decodes bytes with a fatal UTF-8 decoder.
    - A3: an unknown route answers 404 before the body parser runs.
    - B1 and B2: `PORT` and `HOST` follow the other services' settings rules, and a start failure logs one line.
  - `webhook-dispatcher`:
    - A2: the Svix client makes one try with a 5 s limit. SQS redelivery replaces the SDK retries.
    - A3: an unknown route answers 404 before the body parser runs.
    - A4: the poll loop logs any thrown value and keeps polling.
  - `partner-portal`: the Svix client makes one try with a 5 s limit.
  - `partner-site`:
    - C1: a list or summary reply counts only while its own request is the latest.
    - C2: an error state cancels every open summary, list, and detail request.
    - C3: a client error handler answers 400 in the site envelope with `nosniff`. An oversized header gets 400, not 431.
  - `partner-bff` and `partner-receiver`: a client error handler answers 400 in each envelope with `nosniff`.
- Tests: one failing Vitest test per bug, written before the fix. C3 tests send raw bytes over a socket.
- Dependency order: none between components. Each fix is local.
- Data ownership: no change.

## Component Paths
- src/core-api/
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-site/
- src/partner-bff/
- src/partner-receiver/
- docs/
- product.yml

## Scope
- In: the nine fixes, the portal Svix time limit, a failing test for each, and the docs that describe the changed behaviour.
- Out: the open security findings, a bound on the stop time, a site page timeout, and new features.
- Deferred: nothing deferred.

## Assumptions
- The Svix SDK takes a retry count of zero. P1 read SDK 2.11.2 and found `numRetries: 0` (ADR-0038). Impact if wrong: the services wrap each call in their own time limit.
- SQS redelivery replaces the SDK retries. Impact if wrong: a brief Svix fault delays a delivery by one visibility timeout.

## Risks
- Dropping the SDK retries turns a brief Svix fault into a redelivery. Likelihood medium, impact low. Each message keeps its idempotency key.
- A strict charset check refuses a client that sends `charset=utf8`. Likelihood low, impact low. The check accepts both spellings.
- A client error handler that writes to a broken socket throws. Likelihood low, impact low. The handler checks that the socket can still take a write.

## Dependencies
- Upstream: rows 1 to 13 and their services.
- Downstream: round 5 probes again from this state.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1401 - core-api-input-and-settings | ravintio-implement | A charset check, an early 404, and settings checks |
| REQ-1402 - bounded-svix-calls | ravintio-implement | One Svix try with a time limit in two services |
| REQ-1403 - dispatcher-robustness | ravintio-implement | An early 404 and a poll-loop fix |
| REQ-1404 - site-late-replies | ravintio-implement | Request tokens in the page script |
| REQ-1405 - raw-http-errors | ravintio-implement | A client error handler in three services |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 DEC 2026 @ 09:15 AM UTC
