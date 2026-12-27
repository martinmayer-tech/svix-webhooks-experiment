# Design - 0000061-dispatch-at-scale

## Feature
- Problem: nobody knows how many partners the dispatcher can serve, and a distant Svix server slows it.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000061-dispatch-at-scale
- Version: 0.19.0, a minor bump from 0.18.0. `webhook-dispatcher` moves to 0.19.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I can set how many Svix calls run at once, so that a distant Svix server does not slow each webhook.
  - US-002: As an operator, I know the partner count and event rate that keep the delay under 2 s, so that I can plan growth.
  - US-003: As a developer, I can run the tests many times on one Svix server, so that old applications never slow a run.
- Acceptance criteria confirmed: 3 (AC-1 to AC-3 in `feature-brief.md`)
- Constraints: no new dependency.
- Integrations: no contract changes.

## Architecture Layer
- Latency target: dispatch delay p95 under 2 s at 100 partners and 5 events a second.
- Availability target: no change.
- Scalability target: the docs state the measured counts for one dispatcher on a machine of 4 cores.
- Security: the setting has an upper limit, so a typo cannot flood Svix.
- Data privacy: no change.
- Observability: no change.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, and Playwright. No new dependency. No database, ORM, or IaC. Build target: local.
- Components: `sender.ts` takes the limit as an option, and `settings.ts` reads it.
- Setting: `SVIX_MAX_IN_FLIGHT`, a whole number from 1 to 256. The default is 32.
- Load spec: `req-2002-partner-count.spec.ts` runs 100 partners in CI. `DISPATCH_LOAD_PARTNERS` and `DISPATCH_LOAD_RATE` change the load.
- Clean-up: a Playwright global set-up lists the applications before a suite. After it, the helper deletes each one that joined since.
- Dependency order: the setting, then the spec and the helper, then docs.
- Data ownership: Svix owns the applications. The helper runs in tests only.

## Component Paths
- src/webhook-dispatcher/
- src/partner-portal/
- src/partner-receiver/
- src/partner-site/
- src/tracing/
- src/end-to-end/
- docs/
- product.yml

## Scope
- In:
  - The setting, the load spec, the clean-up, and the measured table.
- Out: a cached list, and any change to Svix.
- Deferred: more than one batch at a time, blocked until one process no longer keeps up.

## Assumptions
- A partner sees at most a few events a second. Impact if wrong: the delay grows, and the docs show how to measure it.

## Risks
- The load spec fails on a slow CI host. Likelihood low, impact medium. Its load needs a third of the measured rate.
- The clean-up deletes an application that a person made during a test run. Likelihood low, impact medium. The docs say so.

## Dependencies
- Upstream: the fan-out (ADR-0014), and the bound on each Svix call (ADR-0038).
- Downstream: none.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2001 - calls-in-flight | ravintio-implement | One option |
| REQ-2002 - partner-count | ravintio-implement | One system spec |
| REQ-2003 - clean-test-server | ravintio-implement | One test helper |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 27 DEC 2026 @ 10:57 PM UTC
