# Design - 0000057-rate-limits

## Feature
- Problem: an operator who opens the APIs to a first partner can't stop a caller that guesses credentials or floods a service. A probe judged 3,000 wrong `core-api` keys in 306 ms. Each fake portal token of the right form cost one Svix read.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000057-rate-limits
- Version: 0.15.0, a minor bump from 0.14.0. `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` move to 0.15.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I see one caller stopped at a set request rate, so that it cannot use up the service for the others.
  - US-002: As an operator, I see an address refused after repeated wrong credentials, so that nobody can guess a key.
  - US-003: As a partner developer, I get a 429 with a code and a wait time, so that my client can retry in time.
  - US-004: As an operator, I set both limits per service, so that I can match them to real traffic.
- Acceptance criteria confirmed: 5 (AC-1 to AC-5 in `feature-brief.md`)
- Constraints: counts live in memory. A valid Svix delivery never gets a 429.
- Integrations: each service's `openapi.yaml` gains a 429 reply.

## Architecture Layer
- Latency target: `core-api` read p95 stays under 100 ms. Each check is one map lookup.
- Availability target: not constrained.
- Scalability target: one instance per service. Each limit tracks at most 10,000 callers.
- Security:
  - Auth: no change to any credential. A refused address gets 429 before the service judges its credential, so a right guess looks the same as a wrong one.
  - Data class: caller addresses, held in memory for one window. No log line gains an address.
- Data privacy: an IP address is personal data. The service keeps it for at most one window after its last use, or until the next clean-up.
- Observability: the existing request log line holds the 429 status.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components:
  - `core-api`, `partner-portal`, `partner-bff`, and `partner-receiver` each gain `src/rate-limit.ts`. The four copies are identical, as the stop rule copies are.
- The limiter counts in a fixed window of 60 s that starts at a caller's first request:
  - `take(caller)` counts one request, and gives the wait in seconds when the caller is over the limit.
  - `blocked(caller)` gives the wait and counts nothing.
  - A clock that the tests set drives both. The default is the monotonic `performance.now()`.
- The caller key for an address:
  - An IPv4 address counts alone. An IPv4-mapped IPv6 address counts as its IPv4 address.
  - An IPv6 address counts by its /64 network, because one host can hold a whole /64.
- Limits per service:

| Service | Requests per address | Requests per identity | Failed auth per address |
|---------|----------------------|-----------------------|-------------------------|
| `core-api` | 600 | 600 per API key | 20 |
| `partner-portal` | 600 | 600 per partner | 20 |
| `partner-bff` | 600 | none, until row 17 adds sign-in | none |
| `partner-receiver` | none | none | 20 |

- Check order in each request: the missing `Host` check, the address limit, the failed auth limit, the credential, then the identity limit. `/health` skips every limit.
- The failed auth limit applies only on routes that need a credential.
- The portal counts a failure after Svix answers. Tries in flight at that moment can pass the limit of 20. The address limit bounds them at 600.
- Only a wrong credential counts as a failure. A failed Svix call does not.
- The receiver counts a wrong auth value, a bad signature, and a wrong read token. After 20, it answers 429 before it reads the body.
- The 429 reply holds `RATE_LIMITED`, a fixed message, and `Retry-After` in whole seconds.
- Settings per service: `RATE_LIMIT_PER_MINUTE` (default 600) and `AUTH_FAILURES_PER_MINUTE` (default 20). Each takes a whole number from 1 to 1,000,000. The BFF has only the first, and the receiver only the second.
- Dependency order: the module first, then the four services, then docs.
- Data ownership: each service owns its own counts.

## Component Paths
- src/core-api/
- src/partner-portal/
- src/partner-bff/
- src/partner-receiver/
- src/partner-site/
- src/webhook-dispatcher/
- src/end-to-end/
- src/tracing/
- src/README.md
- docs/
- product.yml
- package-lock.json

## Scope
- In:
  - The limiter, its use in four services, and the two settings.
  - The 429 in each contract, and the docs.
  - Limit settings in the system-test configs that send more than the defaults allow.
- Out: the dispatcher, the partner site, and counts shared between instances.
- Deferred: trust in `X-Forwarded-For`, blocked until a deployment puts a proxy in front of a service.

## Assumptions
- One instance of each service runs. Impact if wrong: the real limit grows with the instance count.
- No proxy sits in front of a service. Impact if wrong: all callers share one count, so one attacker can lock out the rest.

## Risks
- Partners behind one shared address share its failure count. Likelihood low, impact medium. The window is 60 s, and the operator can raise the limit.
- A flood of new addresses fills the count store. Likelihood low, impact medium. The store drops ended windows first, then the oldest entry, at 10,000 callers.
- A system test trips a default limit and fails at random. Likelihood medium, impact medium. Each suite that sends more sets its own limit.

## Dependencies
- Upstream: the shared input rules (ADR-0043) for settings, and the envelope rules (ADR-0032).
- Downstream: row 17 adds a sign-in route, which reuses the failed auth limit.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-1601 - limiter | ravintio-implement | One pure module with a test clock |
| REQ-1602 - core-api-limits | ravintio-implement | Hooks around the key check |
| REQ-1603 - portal-limits | ravintio-implement | Hooks around the token checks |
| REQ-1604 - bff-limits | ravintio-implement | One hook |
| REQ-1605 - receiver-limits | ravintio-implement | Failure counts in the delivery and read paths |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 09:07 PM UTC
