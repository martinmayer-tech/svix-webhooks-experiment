# Design - 0000048-test-round-2

## Feature
- Problem: round 2 of the test rounds found five new edge-case bugs and two open round 1 findings in five components. A partner developer meets replies outside the contract, wrong length limits, or a portal that accepts private hosts.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside eleven archives.
- Feature ID: 0000048-test-round-2
- Version: 0.11.0, a minor bump from 0.10.0. `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-receiver`, and `partner-bff` move to 0.11.0. The `max-component-version` policy then derives 0.11.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner developer, I get 400 for a `limit` or `offset` that is not a whole number, so that no reply holds `null`.
  - US-002: As an operator, I see one log line for an event too large for EventBridge, so that no futile retry runs.
  - US-003: As a partner, I can use emoji up to each stated length, and the portal refuses a private host.
  - US-004: As a partner developer, I get each service's error envelope for a bad URL or a long path part.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no database besides Svix's. No contract gains a field. The receiver and BFF event read routes gain a 400 status (ADR-0032).
- Integrations: EventBridge `PutEvents` from `core-api`, and the Svix endpoint create from the portal.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms, as NFR-001 sets.
- Availability target: not constrained. No change to start-up or shutdown.
- Scalability target: not constrained. The outbox keeps its batch delay and its in-flight limit.
- Security:
  - Auth: no change.
  - With `PORTAL_ALLOW_HTTP` off, the portal refuses internal hosts and `localhost` names in every form the URL parser accepts. ADR-0033 lists the ranges. This stops a partner from pointing Svix at an internal address.
  - Framework error replies stop echoing the raw path and gain `nosniff`.
  - Data class: no change.
- Data privacy: no change.
- Observability: the outbox logs an oversized event once at error level with its id, type, and size, never its body.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5, as ADR-0002 sets. No new dependency. No database, ORM, or IaC. Build target: local.
- Fixes by component:
  - `core-api`:
    - C1: `limit` and `offset` accept decimal digits only. Any other text, such as `Infinity`, `1e1`, or `0x10`, gets 400 `VALIDATION_ERROR` that names the field.
    - S-004: the outbox drops an entry over 262,144 bytes before it batches, and logs it once.
  - `partner-portal`:
    - C2: the partner name and the endpoint description limits count code points.
    - S-002: `checkUrl` refuses a host in a loopback, private, shared, link-local, or metadata range, or a `localhost` name, unless `PORTAL_ALLOW_HTTP` is on.
    - C3 and C4: a bad URL gets 400 `VALIDATION_ERROR`, and a path part over the limit gets 404 `NOT_FOUND`, in the portal envelope.
  - `partner-receiver` and `partner-bff`, C3 and C4: a bad URL gets 400 `VALIDATION_ERROR`, and a path part over the limit gets 404 `NOT_FOUND`, in each envelope.
  - `webhook-dispatcher`, C3 and C5: a bad URL gets 400 and an unknown path gets 404, in the `core-api` error envelope.
- Tests: one failing Vitest test per bug, written before the fix. System tests stay as they are.
- Dependency order: none between the five components. Each fix is local.
- Data ownership: no change.

## Component Paths
- src/core-api/
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/README.md
- docs/
- product.yml
- package-lock.json

## Scope
- In: the seven fixes, a failing test for each, and the docs that describe the changed behaviour.
- Out: the hardening backlog entries, the 0000039 measurement, and new features.
- Deferred: nothing deferred.

## Assumptions
- Every local run that registers a loopback endpoint turns on `PORTAL_ALLOW_HTTP`. Impact if wrong: that run gets 400 on endpoint create, and its suite fails at once.
- No event today passes 256 KB. Impact if wrong: such an event drops at once with a log line, where today it drops after 5 tries.

## Risks
- A DNS name that resolves to a private address still passes the portal check. Likelihood medium, impact medium. The check reads the URL only, and the Svix subnet allowlist stays the guard for names.
- A client that sends `limit=1e1` today gets 400 after the fix. Likelihood low, impact low. The contract sets whole numbers.
- The dispatcher envelope differs from Fastify's. Likelihood low, impact low. Only the liveness check and probes call it.

## Dependencies
- Upstream: rows 1 to 11 and their services.
- Downstream: rounds 3 to 5 probe again from this state.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1201 - core-api-page-numbers | ravintio-implement | A strict decimal check on two query fields |
| REQ-1202 - core-api-oversized-event | ravintio-implement | A size guard in front of the outbox batches |
| REQ-1203 - portal-input-limits | ravintio-implement | Code point counts and a private host check |
| REQ-1204 - framework-error-envelopes | ravintio-implement | One framework error mapping per service |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 24 DEC 2026 @ 11:52 AM UTC
