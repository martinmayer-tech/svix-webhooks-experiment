# Design - 0000002-platform-skeleton

## Feature
- Problem: The repo has no workspace, product manifest, local stack, or CI, so later initiative steps have no base to build on.
- Adoption mode: greenfield
- Feature ID: 0000002-platform-skeleton
- Discovery: see `plan/current/discovery.md` (raw discovery findings. Do not embed them here. This document records confirmed decisions only)
- Initiative: 0000001, step 1, bump minor, planned version 0.1.0

## Product Layer
- User stories:
  - US-001: As a developer, I run lint, type check, and unit tests from the repo root, so that every component shares one toolchain
  - US-002: As a developer, I read the product id from `product.yml`, so that versions and archives name the product
  - US-003: As a developer, I start PostgreSQL, Kafka, Svix with Redis, and Jaeger with one command, so that later steps test against real services
  - US-004: As a component author, I import one package for JSON logging and tracing, so that every service logs and traces the same way
  - US-005: As a reviewer, I see check and stack results on each pull request, so that a broken base never merges
- Acceptance criteria confirmed: 5 (see `feature-brief.md`)
- Constraints: step 1 rows of the chart `## Dependencies` table only. No schema change.
- Integrations: Jaeger (OTLP over HTTP). Svix server with its own PostgreSQL database and Redis.

## Architecture Layer
- Latency target: not applicable, no request path in this step
- Availability target: not applicable, local development stack
- Scalability target: not applicable
- Security: no auth surface in this step. The Svix JWT secret is a random development value in a git-ignored `.env`. Data classification: no user data.
- Data privacy: no regulated data
- Observability: pino JSON logs to stdout with `service` and `version` fields. OpenTelemetry Node SDK with an OTLP HTTP trace exporter to Jaeger. The default endpoint is `http://localhost:4318/v1/traces`, and `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` overrides it.
- Cost boundary: not constrained

## Engineering Layer
- Stack: TypeScript on Node 22, PostgreSQL 16, Docker Compose, GitHub Actions.
- Build target: local. No frontend, ORM, or cloud.
- Components:
  - `platform-telemetry`: shared package that exports `createLogger` (pino) and `startTracing` (OpenTelemetry Node SDK).
  - `local-stack`: the Compose stack definition, `.env.example`, and the `ensure-env` script that writes `.env`.
- Workspace: npm workspaces over `src/*`. Root scripts `lint`, `typecheck`, `test`, `stack:env`, `stack:up`, `stack:down`.
- Data ownership: none for project components. The Svix server owns its `svix` database and its Redis keys.
- Deployment: one Compose project at the repo root, `docker-compose.yml`, with services `postgres`, `redis`, `kafka`, `svix`, and `jaeger`. Each has a health check. `docker compose up --wait --wait-timeout 120` enforces the 120-second bound.
- API versioning: not applicable

## Component Paths
- src/platform-telemetry/
- src/local-stack/
- .github/
- ./package.json
- ./package-lock.json
- ./tsconfig.json
- ./tsconfig.base.json
- ./eslint.config.mjs
- ./vitest.config.ts
- ./docker-compose.yml
- ./.env.example
- ./product.yml
- ./README.md

## Scope
- In: npm workspace with lint, type check, and Vitest. `product.yml`. Compose stack with health checks. `.env` generation. `platform-telemetry` package. GitHub Actions workflow with a check job and a stack job.
- Out: application services, schemas, Kafka topics, log and trace correlation (step 7), production deployment.
- Deferred: nothing deferred.

## Assumptions
- `vitest` brings `@types/node` as its own dependency, so the workspace lists no extra package - impact if wrong: type check fails and the step stops.
- GitHub-hosted `ubuntu-latest` runners ship Docker with Compose - impact if wrong: the CI stack job fails.

## Risks
- Docker Hub rate limits slow or fail image pulls. Likelihood medium, impact medium. The 120-second bound applies after the images are present.
- Svix server image tags change behaviour. Likelihood low, impact medium. The stack pins every image tag.
- Kafka KRaft single-node start exceeds the bound on a slow runner. Likelihood low, impact medium. The health check polls every 5 seconds.

## Dependencies
- Upstream: none
- Downstream: initiative steps 2 to 8
- Approved dependencies: `typescript`, `tsx`, `eslint`, `typescript-eslint`, `vitest`, `pino`, `@opentelemetry/api`, `@opentelemetry/sdk-node`, `@opentelemetry/auto-instrumentations-node`, `@opentelemetry/exporter-trace-otlp-http` (libraries). `postgres:16`, `apache/kafka` (KRaft), `svix/svix-server`, `redis:7`, `jaegertracing/all-in-one` (services). Source: chart `## Dependencies`, step 1.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-001 - workspace-toolchain | ravintio-implement | Root config and scripts, checked by running them |
| REQ-002 - product-manifest | ravintio-implement | One manifest file with a test on its id |
| REQ-003 - local-stack | ravintio-implement | Compose file and env script, with unit tests on the script |
| REQ-004 - telemetry-bootstrap | ravintio-test-writer | Library code with unit tests first |
| REQ-005 - ci-workflow | ravintio-implement | Workflow file, checked by the first CI run |

## Repo Instructions
None

## Confirmation
Human confirmed this design before proceeding: draft-accepted (initiative) // Date and Time confirmed: 04 Dec 2026 @ 04:50 AM UTC
