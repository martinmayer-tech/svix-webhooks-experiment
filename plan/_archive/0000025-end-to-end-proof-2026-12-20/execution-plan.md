# Execution Plan - End-to-end proof and Mac run guide

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000025-end-to-end-proof
**Version:** 0.9.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-901-full-flow.md](requirements/req-901-full-flow.md) | The stack, four endpoints from the portal page, twelve writes for 11 types, four BFF reads, and the site in Chromium |
| [req-902-edge-cases.md](requirements/req-902-edge-cases.md) | A rejected write, a deleted endpoint, and a stopped receiver each leave the other paths unchanged |
| [req-903-flow-timing.md](requirements/req-903-flow-timing.md) | The flow time p95 over 20 writes, the secret scan, the run time, and no silent pass |
| [req-904-mac-coverage-map.md](requirements/req-904-mac-coverage-map.md) | The north-star coverage table in the Mac guide and its Vitest check |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-901 AC-1 and AC-2 |
| AC-2 | REQ-901 AC-3 |
| AC-3 | REQ-902 AC-1 to AC-3 |
| AC-4 | REQ-903 AC-1 and AC-2 |
| AC-5 | REQ-904 AC-1 to AC-3 |

The brief first-run path maps to REQ-901, which makes and removes its own partner and Svix application. Its error path maps to REQ-902. The brief AC-1 names eleven writes. ADR-0008 refuses to delete a customer that an order references, so REQ-901 makes twelve writes that cover the 11 types.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-901 | Playwright | `src/end-to-end/tests/system/req-901-full-flow.spec.ts` |
| REQ-902 | Playwright | `src/end-to-end/tests/system/req-902-edge-cases.spec.ts` |
| REQ-903 | Playwright | `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, in its `REQ-903` describe block |
| REQ-903 AC-3 | Playwright config | `src/end-to-end/playwright.config.ts` throws on a missing Svix variable |
| REQ-904 | Vitest | `src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Flow time | p95 under 5 s from a `core-api` write reply to the event in each of four BFF reads, over 20 writes | The REQ-903 AC-1 samples, 80 in all |
| NFR-002 | Performance | Suite run time | The `end-to-end` system suite ends within 3 minutes in CI | The Playwright run time in the CI log (REQ-903 AC-3) |
| NFR-003 | Security | No run secret in output | 0 matches for any run secret in page text, BFF reply bodies, and process logs | The REQ-903 AC-2 scan |
| NFR-004 | Security | No AWS value in a child | 0 child processes hold a runner `AWS_` value. Each holds the dummy pair `test`/`test` | The support's key-name filter, checked by a REQ-901 test of the built environment |
| NFR-005 | Reliability | Fault isolation | A stopped receiver adds no delay past the 5 s flow time target to the other paths | REQ-902 AC-3 |

The design sets no availability or scalability target, so this plan sets none.

## API Summary

The run adds no HTTP route, so it needs no OpenAPI spec. The suite calls only these existing operations.

| Interface | Operation | Contract | Requirement |
|-----------|-----------|----------|-------------|
| `core-api` | `POST`, `PATCH`, and `DELETE` on products, categories, and customers. `POST /api/v1/orders` and `PATCH /api/v1/orders/{id}/status` | `src/core-api/openapi.yaml` | REQ-901, REQ-902, REQ-903 |
| `partner-portal` | `POST /v1/partners` with the operator token, `GET /v1/endpoints`, and `GET /v1/endpoints/{endpointId}/secret` | `src/partner-portal/openapi.yaml` | REQ-901, REQ-902 |
| Portal page | Sign in, register an endpoint, and delete an endpoint | REQ-405 | REQ-901, REQ-902 |
| `partner-bff` | `GET /v1/webhooks` and `GET /health` | `src/partner-bff/openapi.yaml` | REQ-901 to REQ-903 |
| Site page | The webhook rows and the detail panel | REQ-602, REQ-603 | REQ-901 |
| Svix server | `DELETE /api/v1/app/{app_id}/` at clean-up, as the REQ-506 support does | ADR-0015 | REQ-901 |

## Data Model Summary

The run adds no data store and no data contract. The suite writes only through public APIs. Each run value lives in the test process.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Run secret | end-to-end, for one run | name, value | Fed to the children and scanned for in every output |
| Flow time sample | end-to-end, for one run | write index, BFF port, milliseconds | 4 per timed write |
| Coverage row | docs, in `docs/mac-run-guide.md` | north-star item, cloud specs, Mac checks | One per north-star item |

## Component Interactions

```mermaid
flowchart LR
    T[end-to-end spec] -->|REST writes| C[core-api :3800]
    C -->|PutEvents| F[fake AWS :4040]
    F -->|SQS| D[webhook-dispatcher :3801]
    D -->|messages| S[Svix :8071]
    T -->|Chromium and REST| P[partner-portal :3802]
    P -->|apps and endpoints| S
    S -->|signed deliveries| R[four receivers :3810-3813]
    B[four BFFs :3820-3823] -->|read token| R
    T -->|GET /v1/webhooks| B
    T -->|Chromium| Site[partner-site :3830]
    Site -->|browser fetch| B
```

## Pass signal paths

REQ-901 to REQ-903 judge the chain by the Playwright exit code. Pass signal: exit 0.

| Path | Result | Criterion |
|------|--------|-----------|
| The stack runs, and every check holds | exit 0 | REQ-901 AC-1 to AC-3, REQ-902 AC-1 to AC-3, REQ-903 AC-1 and AC-2 |
| `SVIX_SERVER_URL` or `SVIX_JWT_SECRET` unset | the config throws before any test, exit non-zero | REQ-903 AC-3 |
| The Svix server does not answer | the `beforeAll` health wait fails, exit non-zero | REQ-901 AC-1 |
| A child exits or misses its 30 s health wait | `beforeAll` fails with the child's output, exit non-zero | REQ-901 AC-1 |
| A port is taken | the child exits at start, so `beforeAll` fails, exit non-zero | REQ-901 AC-1 |
| A BFF poll runs past its limit | the check fails and names the BFF port, exit non-zero | REQ-901 AC-2, REQ-902, REQ-903 AC-1 |
| No spec file matches | Playwright exits non-zero with no tests found | REQ-903 AC-3 |

No launcher in the chain exits 0 when it cannot run the test. The root `npm run test:system` exits non-zero when any workspace fails.

## Test impact

The scan grepped `src/*/tests` for `mac-run-guide`, `North-star coverage`, `## Checks`, `package-lock`, `product.yml`, `fake-aws`, `ci.yml`, `src/README`, `component-registry`, `workspaces`, and the new ports 3800 to 3830 and 4040. No public interface change, schema change, path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Output change | `src/partner-portal/tests/unit/test-req-407-mac-portal-check.test.ts` finds its section with `indexOf('## Partner portal check')` and cuts at the next level-2 heading. The new table sits before every check section and holds no `## ` text | U3-coverage-map |
| Output change | `src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts` cuts its section the same way. No change to its section | U3-coverage-map |
| Output change | `src/partner-site/tests/unit/test-req-606-mac-site-check.test.ts` cuts its section the same way. No change to its section | U3-coverage-map |
| Output change | `src/tracing/tests/unit/test-req-806-mac-cloudwatch-check.test.ts` cuts its section the same way and matches its `## Checks` row. The `## Checks` table keeps its rows | U3-coverage-map |
| Schema or data shape change | none found. `src/webhook-dispatcher/tests/system/fake-aws.ts` gains an importer, not a change. `src/tracing/tests/system/req-805-system-trace-flow.spec.ts` and `src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts` already import it | U1-full-flow |
| New test file | none found. `src/end-to-end/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace with a `test:system` script | U1-full-flow |
| New test file | none found. The new edge-case spec matches the same `testMatch` | U2-edge-cases |
| New test file | none found. `src/end-to-end/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace with a `test` script | U3-coverage-map |
| Public interface change | none found for `package-lock` or `workspaces`. The lock file gains the `end-to-end` workspace link only | U1-full-flow |
| Workflow job or step edit | none found. The run edits no workflow | none |

## Branch-point reads

Base: `origin/main` at `47ad832`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch, except the P1 artefacts.

| File | Commit read | Unit |
|------|-------------|------|
| src/end-to-end/package.json | new | U1-full-flow |
| src/end-to-end/tsconfig.json | new | U1-full-flow |
| src/end-to-end/playwright.config.ts | new | U1-full-flow |
| src/end-to-end/tests/system/support.ts | new | U1-full-flow |
| src/end-to-end/tests/system/req-901-full-flow.spec.ts | new | U1-full-flow |
| package-lock.json | 47ad832 | U1-full-flow |
| src/end-to-end/tests/system/support.ts | new | U2-edge-cases |
| src/end-to-end/tests/system/req-902-edge-cases.spec.ts | new | U2-edge-cases |
| docs/mac-run-guide.md | 47ad832 | U3-coverage-map |
| docs/manifest/mac-run-guide.md.yml | 47ad832 | U3-coverage-map |
| src/end-to-end/package.json | new | U3-coverage-map |
| src/end-to-end/vitest.config.ts | new | U3-coverage-map |
| src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts | new | U3-coverage-map |
| src/end-to-end/component.yml | new on origin/main. P1 wrote it in 55f8014 | U4-living-docs |
| src/end-to-end/docs/README.md | new | U4-living-docs |
| src/end-to-end/docs/purpose.md | new | U4-living-docs |
| src/end-to-end/docs/scope.md | new | U4-living-docs |
| src/end-to-end/docs/interface-contract.md | new | U4-living-docs |
| src/end-to-end/docs/dependencies.md | new | U4-living-docs |
| src/end-to-end/docs/risk.md | new | U4-living-docs |
| src/end-to-end/docs/quirks.md | new | U4-living-docs |
| src/end-to-end/docs/test-coverage.md | new | U4-living-docs |
| src/README.md | 47ad832 | U4-living-docs |
| docs/architecture-overview.md | 47ad832 | U4-living-docs |
| docs/component-registry.md | 47ad832 | U4-living-docs |
| docs/dependency-graph.md | 47ad832 | U4-living-docs |
| product.yml | 47ad832 | U4-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-full-flow | none | src/end-to-end/package.json, src/end-to-end/tsconfig.json, src/end-to-end/playwright.config.ts, src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-901-full-flow.spec.ts, package-lock.json | 1 | U2 and U3 build on its workspace, config, and support, and it alone writes the lock file | package-lock.json, port:3800-3830, port:4040 |
| U2-edge-cases | U1-full-flow | src/end-to-end/tests/system/support.ts, src/end-to-end/tests/system/req-902-edge-cases.spec.ts | 2 | none | port:3800-3830, port:4040 |
| U3-coverage-map | U1-full-flow | docs/mac-run-guide.md, docs/manifest/mac-run-guide.md.yml, src/end-to-end/package.json, src/end-to-end/vitest.config.ts, src/end-to-end/tests/unit/test-req-904-mac-coverage-map.test.ts | 2 | none | none |
| U4-living-docs | U1-full-flow, U2-edge-cases, U3-coverage-map | src/end-to-end/component.yml, src/end-to-end/docs/README.md, src/end-to-end/docs/purpose.md, src/end-to-end/docs/scope.md, src/end-to-end/docs/interface-contract.md, src/end-to-end/docs/dependencies.md, src/end-to-end/docs/risk.md, src/end-to-end/docs/quirks.md, src/end-to-end/docs/test-coverage.md, src/README.md, docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 3 | The docs, test counts, and component row record what U1 to U3 built | none |

U1 and U2 share the stack ports, so they never share a batch. U3 runs no stack, so it shares batch 2 with U2. U3 alone writes `src/end-to-end/package.json` in batch 2.

## Unit notes

- U1: `package.json` declares `"name": "@svix-webhooks-experiment/end-to-end"`, `"version": "0.9.0"`, `"private": true`, and `"type": "module"`. It holds `test:system` and `typecheck` scripts and no dependency (ADR-0029). `npm install` once updates the lock file with the workspace link.
- U1: `tsconfig.json` extends `../../tsconfig.base.json` and includes `tests/**/*.ts` and `*.config.ts`, as `src/tracing/tsconfig.json` does.
- U1: the support follows `src/tracing/tests/system/support.ts`. It drops the tracing settings and adds the receiver, BFF, and site start helpers with their own ports.
- U1: the support exports a pure `childEnv` builder. A REQ-901 test checks that its result holds no runner `AWS_` key and holds the dummy pair.
- U1: the receiver needs its endpoint's signing secret, so the spec starts each receiver after the page registers its endpoint. The BFFs and the site start after the receivers.
- U1: if the portal page refuses loopback `http` URLs, U1 registers through the portal API and records the change (A-003).
- U1: the run secrets come from `playwright.config.ts` with `??=`, so each worker load keeps one value.
- U2: U2 may add helpers to `support.ts`, such as a stop for one receiver. It keeps every U1 export unchanged.
- U2: a finding that needs a service change goes to `plan/backlog/` as a new entry. U2 marks the check `test.fixme` with the entry id and records the deviation.
- U3: the coverage table sits between `## Checks` and `## EventBridge bus check`. No row holds the text `## `, so each section test still finds its own heading first.
- U3: the test parses both tables as Markdown pipe rows. It takes the north-star items from the first column of the `What the north star asks for` table.
- U3: if `docs-check` flags the guide word or list limit, U3 raises the limit in `docs/manifest/mac-run-guide.md.yml` and records the reason there.
- U4: `component.yml` moves to `status: "active"` and gains the test counts and quirks. `product.yml` gains the `end-to-end` row. The product version derives to 0.9.0 under `max-component-version`.
- U4: `docs/component-registry.md` and `src/README.md` gain an `end-to-end` row. `docs/architecture-overview.md` and `docs/dependency-graph.md` name the suite as a test-only consumer of each public API.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix delivers to each endpoint apart, so a stopped receiver does not delay the others | REQ-902 AC-3 fails, and the finding goes to the backlog |
| A-002 | The local Svix server delivers within 2 s at p95, as `req-506` measured | REQ-903 AC-1 fails |
| A-003 | The portal page takes loopback `http` endpoint URLs when `PORTAL_ALLOW_HTTP` is on | U1 registers through the portal API and keeps the page for sign-in and delete |
| A-004 | Two stacks of 12 child processes fit in the 3-minute run time | The two specs share one stack through a Playwright global set-up, and ADR-0029 gains a revision |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
