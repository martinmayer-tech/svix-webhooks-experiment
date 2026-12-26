# Design - 0000051-test-round-5

## Feature
- Problem: round 5 found twelve edge-case bugs in seven components. A hung queue call stops the dispatcher for good. A lost Svix reply leaves hidden endpoints in the portal. Several fixes from earlier rounds reached one service and not its siblings.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside fourteen archives.
- Feature ID: 0000051-test-round-5
- Version: 0.14.0, a minor bump from 0.13.0. Seven components move to 0.14.0. The `max-component-version` policy then derives 0.14.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an API client, I get 400 for an id that is not a plain UUID.
  - US-002: As an operator, I see a hung queue call fail in the log, and every service stops within 2 s.
  - US-003: As a client, I get the envelope for raw HTTP errors and 404 for an unknown route from every service.
  - US-004: As an operator, I see one named error for a value that the service can never use.
  - US-005: As a partner, I never see my text altered, and a request with no body works.
  - US-006: As a partner, I never find a leftover endpoint or account after a failed create.
  - US-007: As a partner, I see an error text when the page gets no reply in 10 s.
- Acceptance criteria confirmed: 7 (AC-1 to AC-7 in `feature-brief.md`)
- Constraints: no database besides Svix's. No contract gains a field or a route. New Svix applications and endpoints hold a random `uid`.
- Integrations: SQS from the dispatcher, and the Svix create calls from the portal.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms, as NFR-001 sets.
- Availability target: a hung queue call costs one bounded wait, and polling goes on.
- Scalability target: not constrained.
- Security:
  - Auth: no change to the checks. A token that no client can send now stops the start.
  - Start errors name the variable and never echo its value.
  - Raw HTTP errors carry `nosniff` and never echo the request.
  - Data class: no change.
- Data privacy: no change.
- Observability: a failed undo logs one line. A hung queue call logs one line.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. No new dependency. No database, ORM, or IaC. Build target: local.
- Fixes by component:
  - `api-events` and `core-api`: A1 registers a strict 36-character `uuid` format in each validator.
  - `webhook-dispatcher`:
    - B1: each SQS call gets its own abort signal and time limit, above the long poll for a receive. A stop aborts an open receive.
    - B2, B3, B7, and B8: the raw error handler, and checks for `HOST`, `SVIX_SERVER_URL`, and `SVIX_AUTH_TOKEN`.
  - `core-api`: B2 adds the raw error handler.
  - `partner-portal`:
    - B2 to B8 as in the other services, with the `core-api` body rules of ADR-0040.
    - B9: the endpoint undo logs its failure.
    - C1 and C3: each create sends a random Svix `uid`. After a create with no reply, the portal deletes by that `uid`, with 4 tries over 15 s.
  - `partner-receiver` and `partner-bff`: B3, B5, and B8. The receiver also checks its webhook token, key, and user name.
  - `partner-site`: B3, and a 10 s limit on each page fetch.
  - All six services: a stop closes idle and silent sockets. A reply sent during a stop carries `Connection: close`. After 8 s, a stop closes every socket.
- Tests: one failing Vitest test per bug, written before the fix.
- Dependency order: none between components. Each service keeps its own copy of these rules today.
- Data ownership: no change.

## Component Paths
- src/api-events/
- src/core-api/
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/partner-site/
- docs/
- product.yml

## Scope
- In: the twelve fixes, both waits of backlog 0000055, one doc row, a failing test for each fix, and the docs of each changed behaviour.
- Out: the other open backlog entries, a guarantee of event order, and new features.
- Deferred: nothing deferred.

## Assumptions
- The portal can delete a leftover by the `uid` it sent with the create. P1 tested it. Svix can still apply a create after the last try, and one warning then points to it (ADR-0042).
- An abort signal bounds a whole SDK call. P1 tested it, since the client option bounds only one try (ADR-0041).

## Risks
- A queue time limit below the long poll would fail every quiet poll. Likelihood low, impact high. The limit stays above the poll time, and a test covers a quiet poll.
- An undo after a lost reply deletes the wrong endpoint. Likelihood low, impact high. The match uses a value that is unique to the request.
- A stop that closes sockets cuts off a reply in flight. Likelihood low, impact medium. A test holds a request open across the stop.

## Dependencies
- Upstream: rows 1 to 14 and their services.
- Downstream: the final north-star report.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1501 - strict-uuid-ids | ravintio-implement | One format rule in two validators |
| REQ-1502 - bounded-queue-and-stop | ravintio-implement | An SQS limit and the stop rule in six services |
| REQ-1503 - same-errors-everywhere | ravintio-implement | Raw HTTP errors and early 404s in the remaining services |
| REQ-1504 - settings-that-can-work | ravintio-implement | Start checks for HOST, URL, and tokens |
| REQ-1505 - portal-request-bodies | ravintio-implement | The core-api body rules in the portal |
| REQ-1506 - portal-lost-replies | ravintio-implement | An undo for a create with no reply |
| REQ-1507 - site-fetch-limit | ravintio-implement | A time limit in the page script |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 26 DEC 2026 @ 07:22 PM UTC
