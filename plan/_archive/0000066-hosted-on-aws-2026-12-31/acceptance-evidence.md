---
title: "Acceptance Evidence - 0000066-hosted-on-aws"
summary: "Checks, security, and execution evidence for the production images PR."
---
# Acceptance Evidence - 0000066-hosted-on-aws

## Checks

| Check | Result |
|-------|--------|
| Libraries | `esbuild` 0.28.2 as a build tool, which `tsx` already installed |
| Lint and type check | Exit 0 |
| Unit tests | 1,606 passed, 0 failed |
| System tests | 140 passed, 0 failed |
| Clean clone of `HEAD` | Exit 0 |
| Archetype gates | This repo has none |
| Docs edit pass | 11 files, 3 cycles, `prose-check.mjs` exit 0 |
| Baseline | 1,562 unit and 124 system tests passed before this run |

Self-correct cycles in P3: 0. The review ran in P2, and its fixes came before the final clean clone.

## Requirement coverage

| Requirement | Tests | Every criterion covered |
|-------------|-------|------------------------|
| REQ-2501 build | `test-req-2501-production-build.test.ts` | yes |
| REQ-2502 images | `req-2502-service-images.spec.ts`, `test-req-1801-start-check.test.ts` | yes |
| REQ-2503 trusted proxy | `test-req-2503-trusted-proxy.test.ts` in four services, `req-2503-behind-a-balancer.spec.ts` | yes |
| REQ-2504 whole system | `req-2504-from-images.spec.ts` | yes |

## Security

- Overall risk: low. No critical or high finding. The review found two medium and four low issues, and the agent fixed all six.
- `npm audit` finds nothing in the shipped packages. It lists two moderate faults in a package that only ESLint uses.
- No second reviewer checked the fixes.

## Execution evidence

- Six containers carried an event from a write to the partner site.
- A new `core-api` container delivered an event that waited in the outbox of the old one.
- Behind a small balancer, one caller got 429 and another one got 200. Forged addresses changed nothing.
- Each image ran as user 65532 on a read-only file system, between 208 MB and 211 MB in size.

## Not verified

- A real AWS load balancer and Amazon ECS.
- An arm64 image, and any run on macOS.
