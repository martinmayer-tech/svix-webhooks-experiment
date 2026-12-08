# Design - 0000018-walking-skeleton

## Feature
- Problem: partner developers have no contract-first CRUD API to build against.
- Adoption mode: greenfield. Signal: `src/` holds only `README.md`, and no archive exists.
- Feature ID: 0000018-walking-skeleton
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As a partner developer, I create, read, update, list, and delete products through `core-api`, so that my system can manage the catalogue.
  - US-002: As a partner developer, I read the OpenAPI contract that `core-api` serves, so that I can build a client from it.
  - US-003: As the API owner, I reject calls without a valid API key, so that only known partners reach the data.
  - US-004: As the maintainer, I see lint, type check, unit, and system API tests run on every PR, so that a broken change can't merge.
- Acceptance criteria confirmed: 7 (AC-1 to AC-7 in `feature-brief.md`)
- Constraints: no database. The contract is the source of truth.
- Integrations: none.

## Architecture Layer
- Latency target: p95 under 100 ms for `GET /api/v1/products/{id}` over 200 sequential local requests.
- Availability target: not constrained. The system is a local proof.
- Scalability target: not constrained. The system is a local proof.
- Security: API key in the `x-api-key` header. `CORE_API_KEYS` holds a comma-separated list, with no default. The service refuses to start without it. `/health` and `/openapi.yaml` are public. Data class: internal, fake catalogue data, no PII.
- Data privacy: no regulated data.
- Observability: structured JSON logs through Fastify's pino logger, with a request id. Roadmap row 7 adds tracing.
- Cost boundary: not constrained.

## Engineering Layer
- Stack: TypeScript on Node 22 with Fastify 5. No frontend, database, ORM, or IaC. AWS from row 3. Local Node process, GitHub Actions, build target local.
- Components: `core-api` serves the partner CRUD API from `src/core-api/openapi.yaml`.
- Data ownership: `core-api` owns the in-memory products store.
- Deployment: one local Node process on a configurable port.
- API versioning: URL prefix `/api/v1/`.

## Component Paths
- src/core-api/
- docs/
- .github/workflows/
- package.json
- package-lock.json
- tsconfig.base.json
- eslint.config.mjs
- product.yml
- .gitignore

## Scope
- In: the npm workspace, `core-api` products CRUD, the served contract, API key auth, the CI job, and `docs/mac-run-guide.md`.
- Out: categories, customers, orders, events, Svix, partner services, tracing, and any database.
- Deferred: nothing deferred.

## Assumptions
- Fastify's validator accepts the contract schemas once the loader removes OpenAPI-only keywords. Impact if wrong: the loader needs a schema conversion step.
- Playwright Test 1.63.0 matches the installed browsers. Impact if wrong: browser tests in later rows need `executablePath`.

## Risks
- The contract and the routes drift apart. Likelihood low, impact high. The contract test fails on any drift.
- OpenAPI 3.1 keywords break the Fastify validator. Likelihood low, impact medium.
- CI runners lack a step that the cloud session has. Likelihood medium, impact low. The P3 CI run shows it.

## Dependencies
- Upstream: none.
- Downstream: roadmap rows 2 to 8 build on this workspace.
- Approved dependencies: `fastify`, `yaml`, `typescript`, `tsx`, `vitest`, `@playwright/test@1.63.0`, `eslint`, `typescript-eslint`, `@types/node`. ADR-0006 adds `ajv`, `ajv-formats`, and `@eslint/js`.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-001 - products-crud | ravintio-implement | Handlers and store through the TDD loop |
| REQ-002 - list-pagination | ravintio-implement | Pagination logic needs unit and system tests |
| REQ-003 - validation-errors | ravintio-implement | The error envelope is shared logic |
| REQ-004 - api-key-auth | ravintio-implement | Security behaviour needs a failing test first |
| REQ-005 - contract-parity | ravintio-implement | A test that reads the contract and the routes |
| REQ-006 - ci-job | ravintio-implement | Workflow file checked by its P3 run |
| REQ-007 - mac-run-guide | ravintio-implement | A doc with its manifest |

## Repo Instructions
None

## Confirmation
Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 07 Dec 2026 @ 10:36 PM UTC
