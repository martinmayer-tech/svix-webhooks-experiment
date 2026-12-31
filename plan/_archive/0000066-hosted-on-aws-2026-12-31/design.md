# Design - 0000066-hosted-on-aws

## Feature
- Problem: an operator cannot host the services. Each one starts from source with a development tool, and callers behind a load balancer share one rate limit.
- Adoption mode: standard-iterative. Signal: nine components in `src/` beside the archives.
- Feature ID: 0000066-hosted-on-aws
- Version: 0.24.0, a minor bump from 0.23.0. Each changed component moves to 0.24.0.
- Discovery: see `plan/current/discovery.md`.

## Product Layer
- User stories:
  - US-001: As an operator, I build each service to one file, so that it runs with plain Node and no development tool.
  - US-002: As an operator, I get one small image for each service, so that a container host can run it.
  - US-003: As a partner, I have my own rate limit behind a load balancer, so that another caller can't lock me out.
  - US-004: As an operator, I see an event cross the whole system in containers, so that I trust the images.
- Acceptance criteria confirmed: 4 (AC-1 to AC-4 in `feature-brief.md`)
- Constraints: no database and no AWS account. Each service refuses clear text beyond loopback.
- Integrations: a load balancer that adds `X-Forwarded-For`, and a container host.

## Architecture Layer
- Latency target: no change.
- Availability target: a container stops within 10 s of `SIGTERM` with exit 0.
- Scalability target: one container for `core-api` and one for the portal, because each keeps state in its process.
- Security: a service trusts `X-Forwarded-For` only from a listed address. Each image has no shell, runs as user 65532, and works on a read-only file system. No image holds a secret.
- Data privacy: internal data only. No log line gains a field.
- Observability: the logged caller address becomes the real one behind a trusted proxy.
- Cost boundary: none.

## Engineering Layer
- Stack: TypeScript on Node 22, Fastify 5, Vitest, Playwright, and `esbuild`. No database or ORM. IaC: dockerfile. Build target: docker.
- `service-images` holds the build script, one `Dockerfile`, and the health check.
- `npm run build` writes `src/service-images/dist/{service}/`, with the bundle, the contract, the page, and the event schemas.
- `npm run images` builds one image for each service from that folder. The `Dockerfile` copies files and runs no install.
- `TRUSTED_PROXY_ADDRESSES` takes addresses and CIDR ranges split by commas. Unset trusts none, as today.
- Data ownership: `core-api` keeps its outbox on a mounted folder. Nothing else needs a disk.
- Dependency order: the trusted proxy, then the build, then the images, then the whole system, then docs.

## Component Paths
- src/service-images/
- src/core-api/
- src/partner-portal/
- src/partner-receiver/
- src/partner-bff/
- src/end-to-end/
- docs/
- product.yml
- package.json
- package-lock.json
- .dockerignore
- .github/workflows/ci.yml

## Scope
- In:
  - The four stories above.
- Out: an image for Svix, PostgreSQL, or the collector, and a push to a registry.
- Deferred: the AWS templates, which row 26 holds.

## Assumptions
- The load balancer adds the caller address at the right end of `X-Forwarded-For`. Impact if wrong: callers share a count again.

## Risks
- An operator trusts too wide a range, so a caller forges its address. Likelihood low, impact medium. The start refuses a range wider than /8, and the docs name the right one.
- A bundle misses a file that the source start finds. Likelihood medium, impact high. A test starts each bundle and compares its contract with the source.

## Dependencies
- Upstream: rate limits (ADR-0045), TLS (ADR-0047), and the outbox file (ADR-0048).
- Downstream: row 26 runs these images on AWS.
- Approved dependencies: `esbuild` 0.28.2 as a direct development dependency. The repo already installs it through `tsx`.

## Active Skills
None.

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-2501 - production-build | ravintio-implement | One build script |
| REQ-2502 - service-images | ravintio-implement | One Dockerfile and one health check |
| REQ-2503 - trusted-proxy | ravintio-implement | One setting in four services |
| REQ-2504 - whole-system-from-images | ravintio-implement | One end-to-end spec |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 31 Dec 2026 @ 11:50 AM UTC
