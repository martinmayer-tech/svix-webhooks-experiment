# Execution Plan - Test-and-fix round 1

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000047-test-round-1
**Version:** 0.10.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1101-core-api-request-edges.md](requirements/req-1101-core-api-request-edges.md) | Uppercase ids, two `maximum` limits, the empty JSON body, and 400 for an unreadable body (0000031, 0000032, 0000033, B6, B7) |
| [req-1102-core-api-outbox-size.md](requirements/req-1102-core-api-outbox-size.md) | Outbox batches split by entry count and by request bytes (B1) |
| [req-1103-portal-url-check.md](requirements/req-1103-portal-url-check.md) | The portal refuses unsafe URL text and stores the normalised URL (B3) |
| [req-1104-receiver-bff-ids.md](requirements/req-1104-receiver-bff-ids.md) | The `EventId` pattern in the receiver and the cursor check in the BFF (B4, B2) |
| [req-1105-site-client-errors.md](requirements/req-1105-site-client-errors.md) | The site answers 404 for any framework client error (B5) |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1101 AC-1, AC-2, and AC-3 |
| AC-2 | REQ-1101 AC-3, in the unit test and the system spec |
| AC-3 | REQ-1102 AC-1 |
| AC-4 | REQ-1103 AC-1 and AC-2 |
| AC-5 | REQ-1104 AC-1 and AC-3 |
| AC-6 | REQ-1105 AC-1 and AC-2 |

The brief happy path and error path map to all five requirements. The first-run and cross-session paths need no requirement, because no setting and no stored shape changes.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-1101 | Vitest | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts` |
| REQ-1101 AC-3 | Playwright | `src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts` |
| REQ-1102 | Vitest | `src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts` |
| REQ-1103 | Vitest | `src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts` |
| REQ-1104 AC-1 and AC-2 | Vitest | `src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts` |
| REQ-1104 AC-3 | Vitest | `src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts` |
| REQ-1105 | Vitest | `src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | No regression | Every test that passed at the baseline still passes: 582 unit and 78 system tests | The clean-clone suite at P3 |
| NFR-002 | Reliability | Event delivery | All 10 events publish when 10 orders of 100 lines arrive at once, with no call over 262,144 bytes | REQ-1102 AC-1 with the size-checking fake |
| NFR-003 | Performance | `core-api` read latency | p95 under 100 ms, as the `core-api` NFR-001 sets | `src/core-api/tests/system/nfr-001-latency.spec.ts`, unchanged |
| NFR-004 | Security | No raw input echo | 0 replies or log lines that hold a refused `svix-id`, cursor, or URL | REQ-1103 and REQ-1104 tests assert on the detail `field` only |

The design sets no availability or scalability target, so this plan sets none.

## API Summary

The `core-api` contract change is in `openapi-spec.yaml`: two `maximum` limits and the contract version 0.10.0. No route appears or disappears, and no contract gains a status. The other four contracts keep their schemas.

| Method | Path | Change | Requirement |
|--------|------|--------|-------------|
| GET, PATCH, DELETE | `/api/v1/{products,categories,customers}/{id}`, `/api/v1/orders/{id}` | An uppercase path id finds the record | REQ-1101 |
| POST, PATCH | `core-api` bodies with an id field | An uppercase body id finds its reference | REQ-1101 |
| GET | `core-api` list routes | `offset` above the safe limit gets 400. An uppercase id filter matches | REQ-1101 |
| POST, PATCH | `core-api` bodies with `Money` | `amount` above the safe limit gets 400 | REQ-1101 |
| DELETE | `/api/v1/{products,categories,customers}/{id}` | An empty JSON body gets 204 | REQ-1101 |
| any | `core-api` routes | A 413 or 415 from the framework becomes 400 `VALIDATION_ERROR` | REQ-1101 |
| POST | `/v1/endpoints` (portal) | Unsafe URL text gets 400. The reply holds the normalised URL | REQ-1103 |
| POST | `/webhooks` (receiver) | A `svix-id` outside the pattern gets 400 after the signature check | REQ-1104 |
| GET | `/v1/events/{id}` (receiver) | An id outside the pattern gets 404 | REQ-1104 |
| GET | `/v1/webhooks` (BFF) | A bad cursor gets 400 with no receiver call. A receiver 400 becomes 400 | REQ-1104 |
| any | site routes | A framework client error gets 404 `NOT_FOUND` | REQ-1105 |

The OpenAPI artefact is the only conditional artefact the design triggers. No service changes its start-up, settings, or deploy shape, so no operational model applies. No target or spend changes, so no SLO or cost model applies.

## Data Model Summary

No entity, field, or owner changes. `Money.amount` gains a cap, which migration proposal M-004 records as not destructive (ADR-0030).

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Money | core-api | `amount` from 0 to 9007199254740991, `currency` | Product price, order line prices, and order total |
| Endpoint metadata | partner-portal, in Svix | `url` now the normalised `href` | One Svix endpoint per record |
| Stored event | partner-receiver | `id` matches the `EventId` pattern | Read by the BFF |

## Component Interactions

```mermaid
flowchart LR
    C[client] -->|REST| A[core-api]
    A -->|PutEvents, split by size| E[EventBridge]
    P[partner] -->|POST /v1/endpoints| PO[partner-portal]
    PO -->|normalised URL| S[Svix]
    S -->|signed delivery| R[partner-receiver]
    B[partner-bff] -->|checked cursor| R
    Site[partner-site page] -->|browser fetch| B
```

## Test impact

The scan grepped `src/*/tests` for `413`, `415`, `BAD_REQUEST`, `cannot be read`, `toUpperCase`, `offset=`, `MAX_SAFE`, `9007199254740991`, `1e21`, `openapi.yaml`, `createOutbox`, `batchSize`, `url:`, `.url).toBe`, `svix-id`, `msg_`, `cursor=`, `cursor-page`, and `500`. No path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` line 527 sends `cursor=Y3Vyc29y`, which decodes to `cursor` and breaks the cursor rule. It now gets 400. U5 swaps in `eyJzIjoxfQ`, a valid cursor | U5-bff-cursor |
| Public interface change | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` lines 621 and 622 expect 400 for an empty cursor and a 201-character cursor. Both still get 400. Line 159 returns `cursor-page-2` from the fake, and the BFF passes it through unchecked. No edit | U5-bff-cursor |
| Public interface change | `src/partner-receiver/tests/unit/test-req-502-verified-receipt.test.ts` line 453 expects 401 for a missing `svix-id`. The id check runs after the signature check, so it holds. No edit | U4-receiver-ids |
| Public interface change | `src/partner-receiver/tests/unit/test-req-503-repeat-and-schema-checks.test.ts` and `test-req-504-event-read-api.test.ts` use ids such as `msg_1` and `msg_${index}`. All match the pattern. No edit | U4-receiver-ids |
| Public interface change | none found for an odd `svix-id` in `src/partner-receiver/tests/system`, `src/partner-site/tests/system`, or `src/end-to-end/tests/system`. Each uses `msg_` with hex or a UUID | U4-receiver-ids |
| Public interface change | `src/partner-receiver/tests/unit/test-req-503-repeat-and-schema-checks.test.ts` lines 303 to 363 expect 413 from the receiver. The receiver keeps its 413. No edit | none |
| Public interface change | none found for a `core-api` test that expects 413, 415, or `BAD_REQUEST` | U1-core-api-edges |
| Public interface change | none found for an uppercase id in `core-api` tests. `test-req-003-customers-crud.test.ts` line 85 and `req-103-customers-crud.spec.ts` line 60 uppercase an email, not an id. No edit | U1-core-api-edges |
| Public interface change | `src/core-api/tests/unit/test-req-002-list-pagination.test.ts` and `src/core-api/tests/system/req-002-list-pagination.spec.ts` use small offsets. The cap leaves them valid. No edit | U1-core-api-edges |
| Schema or data shape change | `src/core-api/tests/unit/test-req-005-contract-parity.test.ts`, `src/core-api/tests/unit/contract-validator.ts`, `src/core-api/tests/system/req-005-contract-parity.spec.ts`, and `src/core-api/tests/system/nfr-002-auth-coverage.spec.ts` read `openapi.yaml`. The limits change no path, method, or status. No edit | U1-core-api-edges |
| Schema or data shape change | none found for an amount at or above the safe limit in any test or fixture | U1-core-api-edges |
| Output change | `src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts` AC-1 expects calls of 10, 10, and 3 small entries. The byte limit leaves them as they are. No edit | U2-outbox-size |
| Output change | `src/core-api/tests/unit/test-req-802-event-trace.test.ts` builds an outbox with small events. No edit | U2-outbox-size |
| Output change | `src/partner-portal/tests/unit/test-req-404-endpoint-registration.test.ts` and `test-req-403-partner-auth.test.ts` compare `url` to text such as `https://hooks.partner-a.example/in`. Each already equals its `href`. No edit | U3-portal-url |
| Output change | `src/partner-portal/tests/system/req-405-portal-page.spec.ts`, `req-406-system-portal-flow.spec.ts`, and `src/end-to-end/tests/system/support.ts` use URLs with a path, which equal their `href`. No edit | U3-portal-url |
| Output change | none found for a site test that expects 500 for a request body | U6-site-errors |
| New test file | `src/core-api/vitest.config.ts` includes `tests/unit/**/*.test.ts`. `src/core-api/playwright.config.ts` matches `**/*.spec.ts` in `tests/system` | U1-core-api-edges |
| New test file | `src/core-api/vitest.config.ts` picks up the new test | U2-outbox-size |
| New test file | `src/partner-portal/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U3-portal-url |
| New test file | `src/partner-receiver/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U4-receiver-ids |
| New test file | `src/partner-bff/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U5-bff-cursor |
| New test file | `src/partner-site/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U6-site-errors |

## Branch-point reads

Base: `origin/main` at `49f51ab`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch, except the P1 artefacts.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/app.ts | 47ad832 | U1-core-api-edges |
| src/core-api/src/errors.ts | 12729a1 | U1-core-api-edges |
| src/core-api/src/ids.ts | new | U1-core-api-edges |
| src/core-api/openapi.yaml | 7cf7153 | U1-core-api-edges |
| src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts | new | U1-core-api-edges |
| src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts | new | U1-core-api-edges |
| src/core-api/src/events/outbox.ts | 47ad832 | U2-outbox-size |
| src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts | new | U2-outbox-size |
| src/partner-portal/src/auth-options.ts | 8b6018b | U3-portal-url |
| src/partner-portal/openapi.yaml | 8b6018b | U3-portal-url |
| src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts | new | U3-portal-url |
| src/partner-receiver/src/app.ts | 47ad832 | U4-receiver-ids |
| src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts | new | U4-receiver-ids |
| src/partner-bff/src/list-query.ts | 6e946a1 | U5-bff-cursor |
| src/partner-bff/src/receiver-client.ts | 6e946a1 | U5-bff-cursor |
| src/partner-bff/src/errors.ts | 6e946a1 | U5-bff-cursor |
| src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts | new | U5-bff-cursor |
| src/partner-bff/tests/unit/test-req-505-bff-views.test.ts | 6e946a1 | U5-bff-cursor |
| src/partner-site/src/app.ts | 47ad832 | U6-site-errors |
| src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts | new | U6-site-errors |
| src/core-api/component.yml | 47ad832 | U7-living-docs |
| src/core-api/docs/interface-contract.md | 47ad832 | U7-living-docs |
| src/core-api/docs/data-contract.md | 4fdcae2 | U7-living-docs |
| src/core-api/docs/quirks.md | 47ad832 | U7-living-docs |
| src/core-api/docs/risk.md | 4fdcae2 | U7-living-docs |
| src/core-api/docs/test-coverage.md | 47ad832 | U7-living-docs |
| src/core-api/docs/migrations/proposed-money-amount-maximum.md | new on origin/main. P1 wrote it in 75358c6 | U7-living-docs |
| src/partner-portal/component.yml | 47ad832 | U7-living-docs |
| src/partner-portal/docs/interface-contract.md | 47ad832 | U7-living-docs |
| src/partner-portal/docs/quirks.md | 47ad832 | U7-living-docs |
| src/partner-portal/docs/test-coverage.md | 47ad832 | U7-living-docs |
| src/partner-receiver/component.yml | 47ad832 | U7-living-docs |
| src/partner-receiver/docs/interface-contract.md | 47ad832 | U7-living-docs |
| src/partner-receiver/docs/quirks.md | 47ad832 | U7-living-docs |
| src/partner-receiver/docs/test-coverage.md | 47ad832 | U7-living-docs |
| src/partner-bff/component.yml | 47ad832 | U7-living-docs |
| src/partner-bff/docs/interface-contract.md | 47ad832 | U7-living-docs |
| src/partner-bff/docs/quirks.md | 47ad832 | U7-living-docs |
| src/partner-bff/docs/test-coverage.md | 47ad832 | U7-living-docs |
| src/partner-site/component.yml | 47ad832 | U7-living-docs |
| src/partner-site/docs/interface-contract.md | 47ad832 | U7-living-docs |
| src/partner-site/docs/quirks.md | 47ad832 | U7-living-docs |
| src/partner-site/docs/test-coverage.md | 47ad832 | U7-living-docs |
| src/README.md | 49f51ab | U7-living-docs |
| docs/component-registry.md | 49f51ab | U7-living-docs |
| docs/api-index.md | e30a255 | U7-living-docs |
| product.yml | 49f51ab | U7-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api-edges | none | src/core-api/src/app.ts, src/core-api/src/errors.ts, src/core-api/src/ids.ts, src/core-api/openapi.yaml, src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts, src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts | 1 | none | vitest:core-api, port:3000, port:4010 |
| U3-portal-url | none | src/partner-portal/src/auth-options.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts | 1 | none | vitest:partner-portal |
| U4-receiver-ids | none | src/partner-receiver/src/app.ts, src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts | 1 | none | vitest:partner-receiver |
| U5-bff-cursor | none | src/partner-bff/src/list-query.ts, src/partner-bff/src/receiver-client.ts, src/partner-bff/src/errors.ts, src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts, src/partner-bff/tests/unit/test-req-505-bff-views.test.ts | 1 | none | vitest:partner-bff |
| U6-site-errors | none | src/partner-site/src/app.ts, src/partner-site/tests/unit/test-req-1105-site-client-errors.test.ts | 1 | none | vitest:partner-site, port:3500 |
| U2-outbox-size | U1-core-api-edges | src/core-api/src/events/outbox.ts, src/core-api/tests/unit/test-req-1102-core-api-outbox-size.test.ts | 2 | It runs the `core-api` Vitest suite, and its AC-1 builds the app that U1 edits, so it waits for U1 | vitest:core-api |
| U7-living-docs | U1-core-api-edges, U2-outbox-size, U3-portal-url, U4-receiver-ids, U5-bff-cursor, U6-site-errors | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/data-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/core-api/docs/migrations/proposed-money-amount-maximum.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, src/partner-site/component.yml, src/partner-site/docs/interface-contract.md, src/partner-site/docs/quirks.md, src/partner-site/docs/test-coverage.md, src/README.md, docs/component-registry.md, docs/api-index.md, product.yml | 3 | The docs, test counts, and versions record what U1 to U6 built | none |

The five fixes touch five workspaces with no shared file, so batch 1 runs them together. U1 and U2 both edit `core-api` and share its Vitest run, so U2 waits a batch. Only U1 starts a system server, on ports 3000 and 4010. No unit writes `package-lock.json`, because no dependency changes.

## Unit notes

- U1: the id hook runs as a `preHandler`, after the schema check, so a value that breaks `format: uuid` still gets 400. It lowercases `params.id`, the body fields `categoryId`, `customerId`, and `lines[].productId`, and the query filters `categoryId` and `customerId`.
- U1: the JSON parser replaces Fastify's default for `application/json`. An empty body parses to `undefined`. Any other body parses as before.
- U1: the error handler maps statuses 413 and 415 to 400 `VALIDATION_ERROR` with "The request cannot be read.". Other 4xx statuses keep the `BAD_REQUEST` branch. If A-003 fails, U1 matches on the Fastify error code and records the change.
- U1: `openapi.yaml` takes the two `maximum` limits and the contract version 0.10.0 from `plan/current/openapi-spec.yaml`. Nothing else in the contract changes.
- U1: the system spec sends `DELETE` with `content-type: application/json` and no body to one category, one product, and one customer it creates.
- U2: the size function is an export of `outbox.ts`, such as `entrySize(entry)`. The 256 KB limit is a named constant of 262,144.
- U2: REQ-1102 AC-1 builds the app with an outbox on the fake client through `buildApp({ events })`, and flushes before it reads the fake.
- U3: `checkUrl` runs the text checks before `new URL(raw)`. The `@` check reads the authority between `//` and the next `/`, `?`, or `#`.
- U3: the `url` description in `src/partner-portal/openapi.yaml` changes. The schema keeps `minLength`, `maxLength`, and type.
- U4: the id check sits between the signature check and the repeat check, as ADR-0031 sets. `GET /v1/events/{id}` checks the pattern before the store read. REQ-1104 AC-2 passes before the fix, so it guards the route against a later change. The RED step comes from AC-1.
- U5: the cursor rule copies `decodeCursor` from `src/partner-receiver/src/store.ts`. A comment names that file and ADR-0031.
- U5: `receiver-client.ts` maps a receiver 400 on a list call to the BFF `invalidRequest` error. A 400 on a read call stays 502.
- U6: the handler checks the error's `statusCode`. A value from 400 to 499 gets 404 `NOT_FOUND` and an info-level log line at most.
- U7: each changed `component.yml` moves to version 0.10.0 and gains its new test counts. `product.yml` derives 0.10.0 under `max-component-version`.
- U7: M-004 moves to status `applied`. The `core-api` data contract shows the `Money.amount` cap.
- U7: each interface contract names the new behaviour. Each quirks file names any surprise U1 to U6 found. `docs/api-index.md` changes only where a route description changes.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | AWS counts a `PutEvents` entry as the UTF-8 bytes of its parts plus 14 | A batch near the limit fails, and the retry splits it again |
| A-002 | Real Svix message ids match `^[A-Za-z0-9_-]{1,128}$` | The receiver refuses real deliveries, and the Mac receiver check shows it |
| A-003 | Fastify sets status 413 and 415 on its body-limit and media-type errors | U1 matches on the Fastify error code instead |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
