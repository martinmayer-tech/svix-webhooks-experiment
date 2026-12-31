# Design - 0000068-partner-kit

## Feature
- Problem: a partner developer has a token and a form, and no document. The operator has to explain signatures, payloads, and retries.
- Adoption mode: standard-iterative. Signal: eleven components in `src/` beside the archives.
- Feature ID: 0000068-partner-kit
- Version: 0.27.0, a minor bump from 0.26.0. Each changed component moves to 0.27.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner developer, I follow one page to my first verified webhook, so that I need no help from the operator.
  - US-002: As a partner developer, I run a receiver in my own language, so that I start from a correct signature check.
  - US-003: As a partner developer, I see each event with its fields and an example, so that I can plan my code.
  - US-004: As an operator, I follow a guide to invite a partner that runs its own receiver.
- Acceptance criteria confirmed: 3 (AC-1 to AC-3 in `feature-brief.md`)
- Constraints: no token for the page, no secret on it, and the content security policy of the portal stays.
- Integrations: none new.

## Architecture Layer
- Latency target: the page comes from memory, like the portal page.
- Availability target: as the portal.
- Scalability target: the request limit of the portal covers the page.
- Security: the page is public. It holds the schemas, made-up examples, and one made-up signing secret with that label. The samples listen on loopback, compare in constant time, and limit the body.
- Data privacy: no partner data.
- Observability: the route template in the request log, as for each portal route.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify, Vitest, and Playwright. Database: none. No ORM. IaC: none. Build target: the portal image.
- `src/partner-portal/src/developers.ts` builds the page once at start, from `public/developers.html` and the schemas of `api-events`.
- New public routes: `GET /developers`, `GET /developers.css`, `GET /developers/schemas/{file}`, and `GET /developers/samples/{file}`.
- `src/partner-portal/public/samples/` holds the four receivers. Each one uses its standard library only.
- The page has no script.
- Data ownership: `api-events` keeps the schemas. The portal reads them through its exports.
- Dependency order: samples, then the page, then the operator steps and docs.

## Component Paths
- src/partner-portal/
- src/api-events/
- src/service-images/tests/
- src/service-images/docs/
- src/aws-hosting/
- src/end-to-end/tests/unit/
- docs/
- .github/workflows/ci.yml
- eslint.config.mjs
- product.yml
- package.json
- package-lock.json

## Scope
- In:
  - The four stories above.
- Out: a client library, a tunnel of our own, and partner self sign-up.
- Deferred: none.

## Assumptions
- A partner can give its receiver a public HTTPS address. Impact if wrong: the quick start stops at that step.

## Risks
- A sample goes into production as it is. Likelihood high, impact medium. Each one must be safe by default, and says what to replace.
- The retry times on the page differ from the server after a Svix upgrade. Likelihood low, impact medium. The docs name the setting beside the version.

## Dependencies
- Upstream: the test event (ADR-0056), the delivery log (ADR-0055), and the secret rotation (ADR-0058).
- Downstream: none.
- Approved dependencies: none new.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2801 - developer-page | ravintio-implement | One page and its routes |
| REQ-2802 - samples | ravintio-implement | Four small programs with one set of cases |
| REQ-2803 - first-webhook | ravintio-implement | One system test and the operator steps |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 02:02 PM UTC

## Deviations

- The invite steps are in `docs/aws-guide.md` beside "Add a partner", not in the operations guide. The hosting proof runs them, so `src/aws-hosting/` joined the paths.
- The Mac guide gained a seventh check, and a test in `src/end-to-end/` counts them, so its path joined too.
- The code review led to stronger samples. Java has a time limit, and Python takes chunked bodies. Both handle one delivery at a time. PHP sends no early output.
- The portal serves the schemas without their ban on other fields.
