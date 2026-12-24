# Execution Plan - Test-and-fix round 2

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000048-test-round-2
**Version:** 0.11.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1201-core-api-page-numbers.md](requirements/req-1201-core-api-page-numbers.md) | `limit` and `offset` accept decimal digits only (C1) |
| [req-1202-core-api-oversized-event.md](requirements/req-1202-core-api-oversized-event.md) | The outbox drops an entry over 262,144 bytes on arrival and logs it once (S-004) |
| [req-1203-portal-input-limits.md](requirements/req-1203-portal-input-limits.md) | Code point counts and the private host check in the portal (C2, S-002) |
| [req-1204-framework-error-envelopes.md](requirements/req-1204-framework-error-envelopes.md) | Router errors in each service envelope, and the dispatcher envelope (C3, C4, C5) |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1201 AC-1 and AC-2 |
| AC-2 | REQ-1202 AC-1 and AC-2 |
| AC-3 | REQ-1203 AC-1 |
| AC-4 | REQ-1203 AC-2 |
| AC-5 | REQ-1204 AC-1 |
| AC-6 | REQ-1204 AC-2 and AC-3 |

The brief happy path and error path map to all four requirements. The first-run and cross-session paths need no requirement, because no setting and no stored shape changes.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-1201 | Vitest | `src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts` |
| REQ-1202 | Vitest | `src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts` |
| REQ-1203 | Vitest | `src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts` |
| REQ-1204 portal | Vitest | `src/partner-portal/tests/unit/test-req-1204-framework-error-envelopes.test.ts` |
| REQ-1204 receiver | Vitest | `src/partner-receiver/tests/unit/test-req-1204-framework-error-envelopes.test.ts` |
| REQ-1204 BFF | Vitest | `src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts` |
| REQ-1204 dispatcher | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | No regression | Every test that passed at the baseline still passes: 649 unit and 81 system tests | The clean-clone suite at P3 |
| NFR-002 | Reliability | Local runs | The end-to-end and tracing suites still register `http://127.0.0.1` endpoints with 201 | The clean-clone suite at P3 |
| NFR-003 | Performance | `core-api` read latency | p95 under 100 ms, as the `core-api` NFR-001 sets | `src/core-api/tests/system/nfr-001-latency.spec.ts`, unchanged |
| NFR-004 | Security | No raw input echo | 0 replies or log lines that hold a raw path, a refused URL, or an oversized entry body | REQ-1202 AC-2 and REQ-1204 AC-1 and AC-2 |

The design sets no availability or scalability target, so this plan sets none.

## API Summary

Two contracts change: the receiver and the BFF each gain a `400` reply on the id read route, at version 0.11.0. `openapi-spec.yaml` holds both whole documents. The portal contract changes one description only. The dispatcher has no OpenAPI file. Its interface contract doc records the new replies.

| Method | Path | Change | Requirement |
|--------|------|--------|-------------|
| GET | `/api/v1/{products,categories,customers,orders}` | Non-decimal `limit` or `offset` gets 400 | REQ-1201 |
| POST | `/v1/partners` (portal) | `name` counts code points | REQ-1203 |
| POST | `/v1/endpoints` (portal) | `description` counts code points. A private host gets 400 when the switch is off | REQ-1203 |
| any | portal, receiver, and BFF paths | A bad URL gets 400. A path part over the limit gets 404 | REQ-1204 |
| GET | `/v1/events/{id}` (receiver), `/v1/webhooks/{id}` (BFF) | The contract lists 400 | REQ-1204 |
| any | dispatcher paths | An unknown path gets 404 and a bad URL gets 400, in the `core-api` envelope | REQ-1204 |

The OpenAPI artefact is the only conditional artefact the design triggers. No service changes its start-up, settings, or deploy shape, so no operational model applies. No target or spend changes, so no SLO or cost model applies. No schema changes, so no migration proposal applies.

## Data Model Summary

No entity, field, or owner changes. The outbox queue holds no oversized entry, but its shape stays the same.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Outbox entry | core-api, in memory | `Source`, `DetailType`, `Detail` at most 262,144 counted bytes | One entry per API event |
| Partner app | partner-portal, in Svix | `name` of 1 to 100 code points | Holds the partner's endpoints |
| Endpoint metadata | partner-portal, in Svix | `url` with a public host unless the switch is on, `description` of at most 200 code points | One Svix endpoint per record |

## Component Interactions

```mermaid
flowchart LR
    C[client] -->|REST, decimal page numbers| A[core-api]
    A -->|PutEvents, no oversized entry| E[EventBridge]
    P[partner] -->|POST /v1/endpoints| PO[partner-portal]
    PO -->|public host only| S[Svix]
    S -->|signed delivery| R[partner-receiver]
    B[partner-bff] -->|GET /v1/events| R
    H[liveness probe] -->|GET /health| D[webhook-dispatcher]
```

## Test impact

The scan grepped `src/*/tests` for the page numbers: `limit=`, `offset=`, `1e21`, and `query: {`. For the outbox it grepped `entrySize`, `MAX_REQUEST_BYTES`, and `dropped`. For the portal it grepped `repeat(`, non-ASCII text, `https://` hosts, `127.0.0.1`, and `PORTAL_ALLOW_HTTP`. For router errors it grepped `%E0`, `414`, `FST_ERR`, `maxParamLength`, `nosniff`, `NOT_FOUND`, `does not exist`, `openapi.yaml`, and the dispatcher `buildApp`. No path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts` line 121 and `src/core-api/tests/system/req-1101-core-api-request-edges.spec.ts` line 56 send `offset=1e21` and expect 400 with an `offset` detail. The new check gives the same reply, so the detail must name `offset`. No edit | U1-core-api-page-numbers |
| Public interface change | `src/core-api/tests/unit/test-req-002-list-pagination.test.ts`, `test-req-001-categories-crud.test.ts`, `src/core-api/tests/system/req-002-list-pagination.spec.ts`, and `req-005-contract-parity.spec.ts` use plain digits, and `limit=0` still fails the schema. No edit | U1-core-api-page-numbers |
| Public interface change | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts` lines 39 and 45 pass `limit: 5` as a number in an inject query. Inject sends the text `5`. No edit | U1-core-api-page-numbers |
| Output change | `src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts` and `test-req-1102-core-api-outbox-size.test.ts` use entries at or under 262,144 bytes. No entry drops, so no log line changes. No edit | U2-core-api-oversized-event |
| Output change | `src/partner-portal/tests/unit/test-req-402-partner-onboarding.test.ts` lines 132 and 139 and `test-req-404-endpoint-registration.test.ts` lines 297 and 302 use ASCII text, where both counts agree. No edit | U3-portal-input-limits |
| Public interface change | `src/partner-portal/tests/unit/test-req-1103-portal-url-check.test.ts` line 117 registers `http://127.0.0.1:3810/webhooks` with the switch on, and line 128 expects a refusal with it off. Both hold. No edit | U3-portal-input-limits |
| Public interface change | none found for an `https://` private host in any test. The hosts are `hooks.example`, `h.example`, and the like | U3-portal-input-limits |
| Public interface change | `src/partner-portal/playwright.config.ts`, `src/partner-receiver/playwright.config.ts`, `src/end-to-end/tests/system/support.ts`, and `src/tracing/tests/system/req-805-system-trace-flow.spec.ts` set `PORTAL_ALLOW_HTTP` to `true`. Loopback registration holds. No edit | U3-portal-input-limits |
| Output change | `src/partner-portal/tests/unit/test-req-401-portal-settings-and-health.test.ts` line 278 expects the `NOT_FOUND` envelope for an unknown route. The not-found handler stays. No edit | U4-portal-framework-errors |
| Output change | none found for a portal, receiver, BFF, or dispatcher test that expects Fastify's own 400 or 414 body | U4-portal-framework-errors |
| Output change | `src/partner-receiver/tests/unit/test-req-1104-receiver-bff-ids.test.ts` lines 142 and 158 read ids of 128 and 129 characters. Both stay under the limit of 1024. No edit | U5-receiver-framework-errors |
| Schema or data shape change | `src/partner-receiver/tests/unit/test-u1-scaffold.test.ts` line 13 and `test-req-501-receiver-settings-and-health.test.ts` line 358 read `openapi.yaml`. They compare the path list and the served text, which still match. No edit | U5-receiver-framework-errors |
| Output change | `src/partner-bff/tests/unit/test-req-1104-receiver-bff-ids.test.ts` line 129 sends a 128-character id. It still reaches the receiver client. No edit | U6-bff-framework-errors |
| Schema or data shape change | `src/partner-bff/tests/unit/test-u1-scaffold.test.ts` line 13 compares the path list, which stays. No edit | U6-bff-framework-errors |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-304-dispatcher-settings-and-health.test.ts` line 94 expects 200 from `/health`. It holds. No edit | U7-dispatcher-framework-errors |
| New test file | `src/core-api/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U1-core-api-page-numbers |
| New test file | `src/core-api/vitest.config.ts` picks up the new test | U2-core-api-oversized-event |
| New test file | `src/partner-portal/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U3-portal-input-limits |
| New test file | `src/partner-portal/vitest.config.ts` picks up the new test | U4-portal-framework-errors |
| New test file | `src/partner-receiver/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U5-receiver-framework-errors |
| New test file | `src/partner-bff/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U6-bff-framework-errors |
| New test file | `src/webhook-dispatcher/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U7-dispatcher-framework-errors |

## Branch-point reads

Base: `origin/main` at `1d8cb4d`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch, except the P1 artefacts.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/app.ts | 1d8cb4d | U1-core-api-page-numbers |
| src/core-api/src/page-numbers.ts | new | U1-core-api-page-numbers |
| src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts | new | U1-core-api-page-numbers |
| src/core-api/src/events/outbox.ts | 1d8cb4d | U2-core-api-oversized-event |
| src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts | new | U2-core-api-oversized-event |
| src/partner-portal/src/app.ts | 47ad832 | U3-portal-input-limits, U4-portal-framework-errors |
| src/partner-portal/src/auth-options.ts | 1d8cb4d | U3-portal-input-limits |
| src/partner-portal/src/private-hosts.ts | new | U3-portal-input-limits |
| src/partner-portal/openapi.yaml | 1d8cb4d | U3-portal-input-limits |
| src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts | new | U3-portal-input-limits |
| src/partner-portal/tests/unit/test-req-1204-framework-error-envelopes.test.ts | new | U4-portal-framework-errors |
| src/partner-receiver/src/app.ts | 1d8cb4d | U5-receiver-framework-errors |
| src/partner-receiver/openapi.yaml | 6e946a1 | U5-receiver-framework-errors |
| src/partner-receiver/tests/unit/test-req-1204-framework-error-envelopes.test.ts | new | U5-receiver-framework-errors |
| src/partner-bff/src/app.ts | 1d8cb4d | U6-bff-framework-errors |
| src/partner-bff/openapi.yaml | 6e946a1 | U6-bff-framework-errors |
| src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts | new | U6-bff-framework-errors |
| src/webhook-dispatcher/src/app.ts | 47ad832 | U7-dispatcher-framework-errors |
| src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts | new | U7-dispatcher-framework-errors |
| src/core-api/component.yml | 1d8cb4d | U8-living-docs |
| src/core-api/docs/interface-contract.md | 1d8cb4d | U8-living-docs |
| src/core-api/docs/quirks.md | 1d8cb4d | U8-living-docs |
| src/core-api/docs/risk.md | 1d8cb4d | U8-living-docs |
| src/core-api/docs/test-coverage.md | 1d8cb4d | U8-living-docs |
| src/partner-portal/component.yml | 1d8cb4d | U8-living-docs |
| src/partner-portal/docs/interface-contract.md | 1d8cb4d | U8-living-docs |
| src/partner-portal/docs/quirks.md | 1d8cb4d | U8-living-docs |
| src/partner-portal/docs/risk.md | 8b6018b | U8-living-docs |
| src/partner-portal/docs/test-coverage.md | 1d8cb4d | U8-living-docs |
| src/partner-receiver/component.yml | 1d8cb4d | U8-living-docs |
| src/partner-receiver/docs/interface-contract.md | 1d8cb4d | U8-living-docs |
| src/partner-receiver/docs/quirks.md | 1d8cb4d | U8-living-docs |
| src/partner-receiver/docs/test-coverage.md | 1d8cb4d | U8-living-docs |
| src/partner-bff/component.yml | 1d8cb4d | U8-living-docs |
| src/partner-bff/docs/interface-contract.md | 1d8cb4d | U8-living-docs |
| src/partner-bff/docs/quirks.md | 1d8cb4d | U8-living-docs |
| src/partner-bff/docs/test-coverage.md | 1d8cb4d | U8-living-docs |
| src/webhook-dispatcher/component.yml | 47ad832 | U8-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 47ad832 | U8-living-docs |
| src/webhook-dispatcher/docs/quirks.md | 47ad832 | U8-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | 47ad832 | U8-living-docs |
| src/README.md | 49f51ab | U8-living-docs |
| docs/component-registry.md | 1d8cb4d | U8-living-docs |
| docs/architecture-overview.md | 1d8cb4d | U8-living-docs |
| product.yml | 1d8cb4d | U8-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api-page-numbers | none | src/core-api/src/app.ts, src/core-api/src/page-numbers.ts, src/core-api/tests/unit/test-req-1201-core-api-page-numbers.test.ts | 1 | none | vitest:core-api |
| U3-portal-input-limits | none | src/partner-portal/src/app.ts, src/partner-portal/src/auth-options.ts, src/partner-portal/src/private-hosts.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/test-req-1203-portal-input-limits.test.ts | 1 | none | vitest:partner-portal |
| U5-receiver-framework-errors | none | src/partner-receiver/src/app.ts, src/partner-receiver/openapi.yaml, src/partner-receiver/tests/unit/test-req-1204-framework-error-envelopes.test.ts | 1 | none | vitest:partner-receiver |
| U6-bff-framework-errors | none | src/partner-bff/src/app.ts, src/partner-bff/openapi.yaml, src/partner-bff/tests/unit/test-req-1204-framework-error-envelopes.test.ts | 1 | none | vitest:partner-bff |
| U7-dispatcher-framework-errors | none | src/webhook-dispatcher/src/app.ts, src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts | 1 | none | vitest:webhook-dispatcher |
| U2-core-api-oversized-event | U1-core-api-page-numbers | src/core-api/src/events/outbox.ts, src/core-api/tests/unit/test-req-1202-core-api-oversized-event.test.ts | 2 | none | vitest:core-api |
| U4-portal-framework-errors | U3-portal-input-limits | src/partner-portal/src/app.ts, src/partner-portal/tests/unit/test-req-1204-framework-error-envelopes.test.ts | 2 | none | vitest:partner-portal |
| U8-living-docs | U2-core-api-oversized-event, U4-portal-framework-errors, U5-receiver-framework-errors, U6-bff-framework-errors, U7-dispatcher-framework-errors | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/webhook-dispatcher/docs/test-coverage.md, src/README.md, docs/component-registry.md, docs/architecture-overview.md, product.yml | 3 | The docs, test counts, and versions record what U1 to U7 built | none |

Batch 1 runs one unit per workspace, with no shared file and no shared Vitest run. U2 waits for U1 because both run the `core-api` Vitest suite. U4 waits for U3 because both edit `src/partner-portal/src/app.ts` and run the portal suite. No unit starts a system server, so the units share no port. No unit writes `package-lock.json`, because no dependency changes.

## Unit notes

- U1: `page-numbers.ts` exports the check. A `preValidation` hook in `app.ts` runs it on each list route, before Ajv coerces the query. It reads `request.query` text for `limit` and `offset`, and each value of a repeated key.
- U1: a refusal throws a validation error that `toErrorResponse` turns into 400 `VALIDATION_ERROR` with one detail for the field. If A-004 fails, U1 moves the check to `onRequest` and records the change.
- U2: the size test sits in `enqueue`, after the publish span starts. A drop ends the span with an error and logs `event dropped, entry over 262144 bytes` with `eventId`, `eventType`, and `size`.
- U3: `private-hosts.ts` exports one function that takes `URL.hostname` and returns true for a private host. It strips the IPv6 brackets and every final dot first. ADR-0033 lists the ranges.
- U3: `checkUrl` calls it after the parser runs and only when `allowHttp` is false. The name and description checks use `[...text].length`.
- U3: the `url` description in `src/partner-portal/openapi.yaml` names the private host rule. The schema keeps `minLength`, `maxLength`, and type.
- U4, U5, U6: each `frameworkErrors` handler maps status 400 to 400 `VALIDATION_ERROR` and status 414 to 404 `NOT_FOUND`. Any other status gets 500 `INTERNAL_ERROR` with a log line that names the error code only. Each reply sets `nosniff` itself, as `partner-site` does.
- U5, U6: each contract takes the `400` reply and version 0.11.0 from `plan/current/openapi-spec.yaml`. Nothing else in either contract changes.
- U7: the dispatcher gains `frameworkErrors`, `setErrorHandler`, and `setNotFoundHandler`. The bodies copy the `core-api` messages "The request cannot be read." and "No such route.". The handlers stay inside `buildApp`, which stays synchronous.
- U8: each changed `component.yml` moves to version 0.11.0 and gains its new test counts. `product.yml` derives 0.11.0 under `max-component-version`.
- U8: each interface contract names the new replies. The dispatcher doc names its envelope. The portal risk doc names the switch, which opens both http and private hosts.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Every local run that registers a loopback endpoint turns on `PORTAL_ALLOW_HTTP` | That run gets 400 on endpoint create, and its suite fails at once |
| A-002 | No event today passes 256 KB | Such an event drops at once with a log line |
| A-003 | Fastify passes a bad URL with status 400 and an over-long path part with status 414 to `frameworkErrors` | The handler matches on the Fastify error code instead |
| A-004 | A `preValidation` hook sees the raw query text before Ajv coerces it | U1 moves the check to an `onRequest` hook |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
