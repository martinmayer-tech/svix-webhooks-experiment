# Design - 0000025-end-to-end-proof

## Feature
- Problem: a product owner who judges the Svix proof can't see the whole chain work in one run. Each system spec proves one hop, and the north star asks for Playwright tests of everything that can run end to end.
- Adoption mode: standard-iterative. Signal: eight components in `src/` beside nine archives.
- Feature ID: 0000025-end-to-end-proof
- Version: 0.9.0, a minor bump from 0.8.0. `end-to-end` starts at 0.9.0. No other component changes version. The `max-component-version` policy then derives 0.9.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a product owner, I see portal registration lead to every event in the site, so that I trust the chain.
  - US-002: As a product owner, I see each fault leave the other paths unchanged, so that one fault stays local.
  - US-003: As a product owner, I see the time from a write to a stored event, so that I can demo the proof.
  - US-004: As an operator, I read one table of checks per north-star item, so that I know the Mac work that remains.
- Acceptance criteria confirmed: 5 (AC-1 to AC-5 in `feature-brief.md`)
- Constraints: no service changes. No database besides Svix's. No child process inherits an `AWS_` value.
- Integrations: the `core-api`, portal, and BFF REST contracts, and the portal and site pages in Chromium.

## Architecture Layer
- Latency target: p95 under 5 s from a `core-api` write response to the event in each of four BFF reads, over 20 writes.
- Run time target: the `end-to-end` system suite ends within 3 minutes in CI.
- Availability target: not constrained. The suite is a test.
- Scalability target: not constrained. One partner, four endpoints, and about 40 events per run.
- Security:
  - Auth: the suite uses each service's own auth. The portal operator token and partner token, the `core-api` API key, the receiver auth values, and the read tokens are random per run.
  - The suite scans each page, BFF reply, and service log for every secret it made. A match fails the run.
  - Data class: test data only. Names and amounts are fake.
- Data privacy: no personal data. Customer names and emails are fake.
- Observability: each service log goes to the suite's memory, so a failed start shows its output. Tracing stays off in this suite.
- Cost boundary: none. Everything runs on the CI host.

## Engineering Layer
- Stack: TypeScript on Node 22, as ADR-0002 sets. Playwright 1.63.0 with Chromium for the system suite, and Vitest 5.1.2 for the guide check. No new dependency. No database, ORM, or IaC. Build target: local.
- Components:
  - `end-to-end` at `src/end-to-end/`: a test-only workspace. It owns no data and ships no service. Its `test:system` script runs Playwright. Its `test` script runs Vitest.
  - `docs/mac-run-guide.md`: gains a `## North-star coverage` table.
- System suite topology. Ports sit apart from every other workspace:

| Process | Port | Notes |
|---------|------|-------|
| fake AWS | 4040 | `src/webhook-dispatcher/tests/system/fake-aws.ts`, with `PutEvents` and SQS |
| `core-api` | 3800 | Publishes to fake AWS |
| `webhook-dispatcher` | 3801 | Reads fake SQS, sends to the local Svix server |
| `partner-portal` | 3802 | `PORTAL_ALLOW_HTTP=true` for loopback endpoints |
| `partner-receiver` None | 3810 | |
| `partner-receiver` Bearer | 3811 | |
| `partner-receiver` API key | 3812 | |
| `partner-receiver` Basic | 3813 | |
| `partner-bff` | 3820 to 3823 | One BFF per receiver, so the suite reads each through its BFF |
| `partner-site` | 3830 | Reads the Bearer BFF |

- The suite starts each process with `node --import tsx`, as the REQ-805 support does. Each child gets a filtered environment with the dummy AWS pair.
- Flow in the full-flow spec:
  1. The operator API creates one partner. The partner signs in to the portal page and registers four endpoints, one per auth type.
  2. A `core-api` client makes writes that emit all 11 event types.
  3. Each BFF lists one event per type. The site shows the 11 rows in Chromium, and the order detail shows the order fields.
- Edge cases:
  - The partner deletes the API key endpoint in the portal page. A later write reaches the other three receivers only.
  - The suite stops the Basic receiver. A later write still reaches the None and Bearer receivers within the flow time target.
  - A write that `core-api` rejects with 400 emits no event.
- Guide check: a Vitest test reads `docs/mac-run-guide.md`. Each `## ... check` section must appear in the coverage table. Each north-star item must have a row.
- CI: the existing `test:system` step runs every workspace, so the suite joins it with no workflow change.
- Dependency order: the workspace and its support first, then the full-flow spec, the edge cases, and the guide table.
- Data ownership: no new data. The suite writes only through public APIs.

## Component Paths
- src/end-to-end/
- src/README.md
- docs/
- .github/workflows/
- product.yml
- package-lock.json

## Scope
- In:
  - The `end-to-end` workspace, its manifest, docs, and Playwright config.
  - The full-flow spec, the edge-case specs, and the timing check.
  - The coverage table in `docs/mac-run-guide.md` and its Vitest check.
- Out: changes to any service, trace checks (REQ-805 covers them), and real AWS in CI.
- Deferred: nothing deferred.

## Assumptions
- Svix delivers to each endpoint on its own queue, so a stopped receiver does not delay the others. Impact if wrong: the edge-case spec fails, and the finding goes to the backlog.
- The local Svix server delivers within 2 s at p95, as `req-506` measured. Impact if wrong: the flow time target fails.
- The portal page registers loopback `http` endpoints when `PORTAL_ALLOW_HTTP` is on. Impact if wrong: the suite registers through the portal API and keeps the page for sign-in only.

## Risks
- Twelve processes make the suite slow or flaky in CI. Likelihood medium, impact medium. Each process gets a health wait, and each check polls with a time limit.
- A stale Svix application from an earlier run adds deliveries. Likelihood low, impact low. Each run makes a fresh partner and deletes its Svix application at the end.
- A port clashes with another workspace. Likelihood low, impact medium. The suite uses the 3800 and 4040 ranges, which no other workspace uses.
- A secret leaks into a page or log. Likelihood low, impact high. The suite scans every page, reply, and log for each secret it made.

## Dependencies
- Upstream: rows 1 to 9 and their services. Fake AWS from ADR-0011 and ADR-0013. The Svix server from ADR-0015.
- Downstream: the test rounds from ADR-0016 extend this suite with new edge cases.
- Approved dependencies: none new. The workspace uses the root dev dependencies.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-901 - full-flow | ravintio-implement | Twelve processes and two pages in one Playwright spec |
| REQ-902 - edge-cases | ravintio-implement | Three faults across hops in the same topology |
| REQ-903 - flow-timing | ravintio-implement | A p95 and a secret scan over the full flow |
| REQ-904 - mac-coverage-map | ravintio-implement | A doc table with a Vitest check |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 20 DEC 2026 @ 07:02 PM UTC
