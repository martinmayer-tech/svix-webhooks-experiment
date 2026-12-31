# Design - 0000063-partner-data-isolation

## Feature
- Problem: every partner gets the customer and order events of every other partner, and every API key reads every record.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000063-partner-data-isolation
- Version: 0.21.0, a minor bump from 0.20.0. `core-api`, `api-events`, and `webhook-dispatcher` move to 0.21.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I name the partner that each customer belongs to, so that its orders belong to that partner too.
  - US-002: As a partner, I call the API with my own key, so that only I see my customers and orders.
  - US-003: As an operator, I get a clear refusal to start when a key names no partner or two callers share it.
  - US-004: As an integrator, I read the owner from each customer and order event, so that no consumer has to guess it.
  - US-005: As a partner, I know that my customer and order events reach my endpoints only.
  - US-006: As an operator, I see two partners run side by side on the whole system with no shared customer or order.
- Acceptance criteria confirmed: 6 (AC-1 to AC-6 in `feature-brief.md`)
- Constraints: no new dependency and no database.
- Integrations: customers, orders, and their events gain `partnerId`.

## Architecture Layer
- Latency target: an owned event needs one Svix message, whatever the partner count.
- Availability target: no change.
- Scalability target: no change.
- Security: the dispatcher fails closed. The API answers a foreign id as an unknown one.
- Data privacy: customer data reaches the owner only.
- Observability: one error line for each owned event with no application. It holds the event id and type.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Records: a customer stores `partnerId`. An order copies it from its customer.
- Events: the envelope of the five customer and order types requires `partnerId`. The dispatcher reads the envelope only.
- Keys: `keys.ts` joins `core-api`. It maps each key to an operator or to one partner. The auth hook sets the caller on the request, and each route reads it.
- Dispatch: the sender picks one application for an owned event and every application for a catalogue event.
- Data ownership: `core-api` owns the partner of each record. The portal still owns partners.
- Dependency order: records and events, then keys, then dispatch, then docs.

## Component Paths
- src/core-api/
- src/api-events/
- src/webhook-dispatcher/
- src/partner-receiver/
- src/partner-site/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The six stories above.
- Out: a private catalogue for one partner, and a move of a customer between partners.
- Deferred: API keys that the portal makes.

## Assumptions
- `core-api` cannot check that a partner exists. Impact if wrong: the events of a mistyped partner reach nobody, and the log says so.

## Risks
- An operator types a wrong partner id. Likelihood medium, impact medium. The events reach nobody, and one error line names each.
- A client that creates a customer with no `partnerId` gets 400 after the upgrade. Likelihood high, impact low. The error names the field.

## Dependencies
- Upstream: API keys (ADR-0005), event schemas (ADR-0009), and one application for each partner (ADR-0014).
- Downstream: rows 23 and 24 show this data to partners.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2201 - owned-records | ravintio-implement | Two store fields and two routes |
| REQ-2202 - partner-keys | ravintio-implement | One key table and one scope for each route |
| REQ-2203 - key-settings | ravintio-implement | One parser |
| REQ-2204 - owned-events | ravintio-implement | Five schemas and one builder |
| REQ-2205 - routed-dispatch | ravintio-implement | One rule in the sender |
| REQ-2206 - two-partners | ravintio-implement | One system spec |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 DEC 2026 @ 06:39 AM UTC
