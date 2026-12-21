# Design - 0000047-test-round-1

## Feature
- Problem: round 1 of the test rounds found ten edge-case bugs in five components. A partner developer meets wrong statuses, a lost event, a dead link, or a false outage.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside ten archives.
- Feature ID: 0000047-test-round-1
- Version: 0.10.0, a minor bump from 0.9.0. `core-api`, `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site` move to 0.10.0. The `max-component-version` policy then derives 0.10.0. The `core-api` contract `info.version` moves from 0.2.0 to 0.10.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner developer, I get the status the contract names for odd input, so that my client can rely on the contract.
  - US-002: As a partner, I get an event for every write, however large the order, so that no webhook goes missing.
  - US-003: As a partner, I see the portal refuse a malformed endpoint URL, so that Svix gets only clean URLs.
  - US-004: As a partner developer, I can open every listed event, and a bad cursor gets 400, so that the site shows no dead link.
  - US-005: As an operator, I see a 404 for a bad request to the site, so that the logs show real faults only.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no database besides Svix's. The `core-api` contract gains only two `maximum` limits.
- Integrations: EventBridge `PutEvents` from `core-api`, and the Svix endpoint create from the portal.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms, as NFR-001 sets.
- Delivery target: all 10 events publish when 10 orders of 100 lines arrive at once.
- Availability target: not constrained. No change to start-up or shutdown.
- Scalability target: not constrained. The outbox keeps its batch delay and its in-flight limit.
- Security:
  - Auth: no change.
  - The portal refuses URL text with whitespace, control characters, backslashes, a user part, or no `//` after the scheme. This closes a path for odd text to reach Svix and every view.
  - The receiver refuses an id outside its pattern, so no stored id needs escaping.
  - Data class: no change.
- Data privacy: no change.
- Observability: no change. The outbox log keeps its drop line for a call that still fails after 5 tries.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. No new dependency. No database, ORM, or IaC. Build target: local.
- Fixes by component:
  - `core-api`:
    - B1: the outbox splits each batch by count, at most 10, and by request bytes, at most 256 KB. It counts each entry as AWS does: the UTF-8 bytes of source, detail type, detail, and resources, plus 14.
    - 0000031: a route hook lowercases each path id, each body id field, and each query id filter before the stores read them.
    - 0000032 and B7: `Money.amount` and the `offset` query gain `maximum: 9007199254740991` in `openapi.yaml`.
    - 0000033: a JSON content-type parser reads an empty body as no body.
    - B6: the error handler maps 413 and 415 to 400 `VALIDATION_ERROR`, as REQ-003 sets.
  - `partner-portal`, B3: `checkUrl` refuses whitespace, control characters, a backslash, a user part, and text with no `//` after the scheme. The portal stores and sends `url.href`.
  - `partner-receiver`, B4: `POST /webhooks` answers 400 for a `svix-id` outside `^[A-Za-z0-9_-]{1,128}$`. `GET /v1/events/{id}` answers 404 for an id outside it.
  - `partner-bff`, B2: the BFF decodes the cursor with the receiver's rule and answers 400 `VALIDATION_ERROR` that names `cursor`. A receiver 400 on a list call also maps to 400.
  - `partner-site`, B5: the error handler maps any 4xx framework error to 404 `NOT_FOUND`.
- Tests: one failing Vitest test per bug, written before the fix. System tests stay as they are, apart from a new `core-api` system test for the empty `DELETE` body.
- Dependency order: none between the five components. Each fix is local.
- Data ownership: no change.

## Component Paths
- src/core-api/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/partner-site/
- src/README.md
- docs/
- product.yml
- package-lock.json

## Scope
- In: the ten fixes, a failing test for each, and the docs that describe the changed behaviour.
- Out: the hardening backlog entries, the 0000039 measurement, and new features.
- Deferred: nothing deferred.

## Assumptions
- AWS counts a `PutEvents` entry as the UTF-8 bytes of its parts plus 14. Impact if wrong: a batch near the limit fails, and the retry splits it again.
- Real Svix message ids match `^[A-Za-z0-9_-]{1,128}$`. Impact if wrong: the receiver refuses real deliveries, and the Mac receiver check shows it.

## Risks
- Lowercasing ids hides a client bug that sends mixed case. Likelihood low, impact low. The contract allows any case for `format: uuid`.
- The portal now refuses a URL that a partner used before. Likelihood low, impact low. Stores are in memory, so no stored endpoint exists across restarts.
- A tighter receiver check refuses a real Svix delivery. Likelihood low, impact medium. Svix ids use `msg_` and a KSUID, which match the pattern.
- The size split changes event order across batches. Likelihood low, impact low. The outbox keeps entry order inside and across batches.

## Dependencies
- Upstream: rows 1 to 10 and their services.
- Downstream: rounds 2 to 5 probe again from this state.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1101 - core-api-request-edges | ravintio-implement | Four small fixes at the route and contract boundary |
| REQ-1102 - core-api-outbox-size | ravintio-implement | A batch split by bytes with a size-checking fake |
| REQ-1103 - portal-url-check | ravintio-implement | A stricter URL check and the normalised URL |
| REQ-1104 - receiver-bff-ids | ravintio-implement | The id pattern in the receiver and the cursor check in the BFF |
| REQ-1105 - site-client-errors | ravintio-implement | A 4xx mapping in the site error handler |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 DEC 2026 @ 04:04 AM UTC
