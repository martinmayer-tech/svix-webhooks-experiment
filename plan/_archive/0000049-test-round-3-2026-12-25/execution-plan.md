# Execution Plan - Test-and-fix round 3

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000049-test-round-3
**Version:** 0.12.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1301-core-api-event-outbox.md](requirements/req-1301-core-api-event-outbox.md) | The docs drop the cross-batch order claim, a close counts every drop, and each event carries its write time (A1, A2, A3) |
| [req-1302-portal-svix-consistency.md](requirements/req-1302-portal-svix-consistency.md) | Svix-refused header names get 400, half-done changes get an undo, and event types list 502 (B1 to B4) |
| [req-1303-receiver-input-checks.md](requirements/req-1303-receiver-input-checks.md) | The secret body check at start-up and the timestamp pattern check (C1, C2) |
| [req-1304-bff-settings-and-summary.md](requirements/req-1304-bff-settings-and-summary.md) | The receiver URL user part check and the summary 400 mapping (C3, C4) |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1301 AC-1 and AC-2 |
| AC-2 | REQ-1301 AC-3 |
| AC-3 | REQ-1302 AC-1 and AC-2 |
| AC-4 | REQ-1302 AC-3 |
| AC-5 | REQ-1303 AC-1, AC-2, and AC-3 |
| AC-6 | REQ-1304 AC-1, AC-2, and AC-3 |

The brief happy path and error path map to all four requirements. The first-run path maps to REQ-1303 AC-1 and REQ-1304 AC-1. The cross-session path needs no requirement, because no stored shape changes.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-1301 | Vitest | `src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts` |
| REQ-1302 | Vitest | `src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts` |
| REQ-1303 | Vitest | `src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts` |
| REQ-1304 | Vitest | `src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | No regression | Every test that passed at the baseline still passes: 770 unit and 81 system tests | The clean-clone suite at P3 |
| NFR-002 | Observability | Event loss logging | A close that drops events logs the full count in 1 line | REQ-1301 AC-1 |
| NFR-003 | Performance | `core-api` read latency | p95 under 100 ms, as the `core-api` NFR-001 sets | `src/core-api/tests/system/nfr-001-latency.spec.ts`, unchanged |
| NFR-004 | Security | No secret echo | 0 start-up errors, replies, or log lines that hold a refused secret, URL user part, or timestamp | REQ-1303 AC-1 and AC-2, REQ-1304 AC-1 |

The design sets no availability or scalability target, so this plan sets none.

## API Summary

One contract changes: the portal `GET /v1/event-types` lists `502`, and the contract moves to 0.12.0. `openapi-spec.yaml` holds the whole document. The receiver and BFF contracts keep their text, because each fix brings a reply into line with a listed status or pattern.

| Method | Path | Change | Requirement |
|--------|------|--------|-------------|
| POST | `/v1/endpoints` (portal) | Nine more header names and the `x-amzn-` prefix get 400 | REQ-1302 |
| PUT | `/v1/endpoints/{id}/auth` (portal) | The same names get 400. A failed header write puts the old metadata back | REQ-1302 |
| POST | `/v1/partners` (portal) | A failed token hash write deletes the new application | REQ-1302 |
| GET | `/v1/event-types` (portal) | The contract lists 502 | REQ-1302 |
| POST | `/webhooks` (receiver) | A signed odd `svix-timestamp` gets 400 | REQ-1303 |
| GET | `/v1/summary` (BFF) | A receiver 400 gets 502 | REQ-1304 |

The OpenAPI artefact is the only conditional artefact the design triggers. Two start-up checks get stricter, but no service changes its settings list or deploy shape, so no operational model applies. No target or spend changes, so no SLO or cost model applies. No schema changes, so no migration proposal applies.

## Data Model Summary

No entity, field, or owner changes. The event `occurredAt` keeps its type and now equals the record's write time.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| API event | core-api, in memory | `id`, `type`, `occurredAt` equal to the write time, `data` | One event per write |
| Partner app | partner-portal, in Svix | `name`, metadata `kind` and `tokenSha256` | Deleted when its token write fails |
| Endpoint metadata | partner-portal, in Svix | `authType`, `headerName`, `username` | Written before the headers on an auth change |

## Component Interactions

```mermaid
flowchart LR
    C[client] -->|REST write| A[core-api]
    A -->|PutEvents, retry may arrive late| E[EventBridge]
    P[partner] -->|PUT auth, POST endpoints| PO[partner-portal]
    PO -->|metadata, then headers, undo on fault| S[Svix]
    S -->|signed delivery| R[partner-receiver]
    B[partner-bff] -->|GET /v1/events| R
```

## Test impact

The scan grepped `src/*/tests` for each cause. For `core-api` it grepped `newEvent`, `occurredAt`, `events left`, `dropped:`, `closeTimeoutMs`, and `readFileSync` of a docs file. For the portal it grepped `headerName: '`, `is reserved`, `setEndpointHeaders`, `setApplicationMetadata`, `createApplication`, `PortalSvix`, `event-types`, `openapi.yaml`, and `502`. For the receiver it grepped `whsec_`, `RECEIVER_SIGNING_SECRET`, `must start with`, and `svix-timestamp`. For the BFF it grepped `RECEIVER_URL`, `user@`, `username`, `listEvents(`, and `status: 400`. No path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Output change | `src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts` line 208 expects `dropped: 1` after a close during an outage. The event waits in the queue during backoff, with no batch in flight, so the count holds. No edit | U1-core-api-event-outbox |
| Public interface change | none found for `newEvent` in any test | U1-core-api-event-outbox |
| Output change | `src/core-api/tests/unit/test-req-003-eventbridge-publisher.test.ts` lines 67 and 159, `test-req-004-publisher-settings.test.ts` line 40, `test-req-1102-core-api-outbox-size.test.ts` line 62, `test-req-1202-core-api-oversized-event.test.ts` line 73, and `test-req-802-event-trace.test.ts` line 64 build events with their own `occurredAt`. No route builds them. No edit | U1-core-api-event-outbox |
| Output change | none found for a `core-api` test that reads a docs file | U1-core-api-event-outbox |
| Public interface change | `src/partner-portal/tests/unit/test-req-404-endpoint-registration.test.ts` lines 197 and 733 send `Svix-Id`, which stays refused. Lines 117, 524, and 698 and `src/partner-portal/tests/system/req-406-system-portal-flow.spec.ts` line 39 use `X-Partner-Key`, which stays valid. No edit | U2-portal-svix-consistency |
| Output change | `src/partner-portal/tests/unit/test-req-404-endpoint-registration.test.ts` lines 660 to 760 check the headers and metadata after `PUT /v1/endpoints/{id}/auth`. The new call order gives the same end state. No edit | U2-portal-svix-consistency |
| Schema or data shape change | `src/partner-portal/tests/unit/fake-svix.ts` implements `PortalSvix`, so it gains `deleteApplication` and the new fault switches. `test-req-803-partner-services.test.ts` line 48 types a real port and needs no edit | U2-portal-svix-consistency |
| Schema or data shape change | `src/partner-portal/tests/unit/test-u1-scaffold.test.ts` line 11 reads the path list of `openapi.yaml`, which stays. `test-req-401-portal-settings-and-health.test.ts` line 266 compares the served text with the file, which still match. No edit | U2-portal-svix-consistency |
| Output change | `src/partner-portal/tests/unit/test-req-402-partner-onboarding.test.ts` line 410 expects 502 when Svix is down on create. The create fails before any undo. No edit | U2-portal-svix-consistency |
| Output change | `src/partner-receiver/tests/unit/test-req-501-receiver-settings-and-health.test.ts` lines 164 to 180 refuse a missing, empty, or unprefixed secret. Line 283 checks that the message names the variable, which holds. No edit | U3-receiver-input-checks |
| Public interface change | every receiver unit test and `src/partner-receiver/tests/system/support.ts` line 291 build secrets as `whsec_` and 24 random bytes in base64. `src/partner-site/tests/system/support.ts` line 97 does the same. All stay valid. No edit | U3-receiver-input-checks |
| Public interface change | `src/partner-receiver/tests/unit/test-req-502-verified-receipt.test.ts` line 79 and the other receiver tests send digit timestamps. Line 461 drops the header and still gets 401. No edit | U3-receiver-input-checks |
| Public interface change | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` line 25, `test-req-1104-receiver-bff-ids.test.ts` line 10, and `test-req-1204-framework-error-envelopes.test.ts` line 13 use `http://receiver.test:3300`, with no user part. No edit | U4-bff-settings-and-summary |
| Output change | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` line 682 expects 400 for a list call with `limit=0`. The list mapping stays. No edit | U4-bff-settings-and-summary |
| New test file | `src/core-api/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U1-core-api-event-outbox |
| New test file | `src/partner-portal/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U2-portal-svix-consistency |
| New test file | `src/partner-receiver/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U3-receiver-input-checks |
| New test file | `src/partner-bff/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U4-bff-settings-and-summary |

## Branch-point reads

Base: `origin/main` at `8da33ca`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/events/outbox.ts | 8da33ca | U1-core-api-event-outbox |
| src/core-api/src/events/sink.ts | 4fdcae2 | U1-core-api-event-outbox |
| src/core-api/src/routes/products.ts | 4fdcae2 | U1-core-api-event-outbox |
| src/core-api/src/routes/categories.ts | 4fdcae2 | U1-core-api-event-outbox |
| src/core-api/src/routes/customers.ts | 4fdcae2 | U1-core-api-event-outbox |
| src/core-api/src/routes/orders.ts | 4fdcae2 | U1-core-api-event-outbox |
| src/core-api/docs/data-contract.md | 1d8cb4d | U1-core-api-event-outbox |
| src/core-api/docs/risk.md | 8da33ca | U1-core-api-event-outbox |
| src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts | new | U1-core-api-event-outbox |
| src/partner-portal/src/app.ts | 8da33ca | U2-portal-svix-consistency |
| src/partner-portal/src/auth-options.ts | 8da33ca | U2-portal-svix-consistency |
| src/partner-portal/src/svix-port.ts | 8b6018b | U2-portal-svix-consistency |
| src/partner-portal/src/svix-api.ts | 8b6018b | U2-portal-svix-consistency |
| src/partner-portal/openapi.yaml | 8da33ca | U2-portal-svix-consistency |
| src/partner-portal/tests/unit/fake-svix.ts | 8b6018b | U2-portal-svix-consistency |
| src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts | new | U2-portal-svix-consistency |
| src/partner-receiver/src/settings.ts | 6e946a1 | U3-receiver-input-checks |
| src/partner-receiver/src/app.ts | 8da33ca | U3-receiver-input-checks |
| src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts | new | U3-receiver-input-checks |
| src/partner-bff/src/settings.ts | 6e946a1 | U4-bff-settings-and-summary |
| src/partner-bff/src/receiver-client.ts | 1d8cb4d | U4-bff-settings-and-summary |
| src/partner-bff/src/app.ts | 8da33ca | U4-bff-settings-and-summary |
| src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts | new | U4-bff-settings-and-summary |
| src/core-api/component.yml | 8da33ca | U5-living-docs |
| src/core-api/docs/interface-contract.md | 8da33ca | U5-living-docs |
| src/core-api/docs/quirks.md | 8da33ca | U5-living-docs |
| src/core-api/docs/test-coverage.md | 8da33ca | U5-living-docs |
| src/partner-portal/component.yml | 8da33ca | U5-living-docs |
| src/partner-portal/docs/interface-contract.md | 8da33ca | U5-living-docs |
| src/partner-portal/docs/quirks.md | 8da33ca | U5-living-docs |
| src/partner-portal/docs/risk.md | 8da33ca | U5-living-docs |
| src/partner-portal/docs/test-coverage.md | 8da33ca | U5-living-docs |
| src/partner-receiver/component.yml | 8da33ca | U5-living-docs |
| src/partner-receiver/docs/interface-contract.md | 8da33ca | U5-living-docs |
| src/partner-receiver/docs/quirks.md | 8da33ca | U5-living-docs |
| src/partner-receiver/docs/risk.md | 6e946a1 | U5-living-docs |
| src/partner-receiver/docs/test-coverage.md | 8da33ca | U5-living-docs |
| src/partner-bff/component.yml | 8da33ca | U5-living-docs |
| src/partner-bff/docs/interface-contract.md | 8da33ca | U5-living-docs |
| src/partner-bff/docs/quirks.md | 8da33ca | U5-living-docs |
| src/partner-bff/docs/test-coverage.md | 8da33ca | U5-living-docs |
| docs/architecture-overview.md | 8da33ca | U5-living-docs |
| docs/api-index.md | 8da33ca | U5-living-docs |
| docs/component-registry.md | 8da33ca | U5-living-docs |
| product.yml | 8da33ca | U5-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api-event-outbox | none | src/core-api/src/events/outbox.ts, src/core-api/src/events/sink.ts, src/core-api/src/routes/products.ts, src/core-api/src/routes/categories.ts, src/core-api/src/routes/customers.ts, src/core-api/src/routes/orders.ts, src/core-api/docs/data-contract.md, src/core-api/docs/risk.md, src/core-api/tests/unit/test-req-1301-core-api-event-outbox.test.ts | 1 | none | vitest:core-api, tsc:core-api |
| U2-portal-svix-consistency | none | src/partner-portal/src/app.ts, src/partner-portal/src/auth-options.ts, src/partner-portal/src/svix-port.ts, src/partner-portal/src/svix-api.ts, src/partner-portal/openapi.yaml, src/partner-portal/tests/unit/fake-svix.ts, src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts | 1 | none | vitest:partner-portal, tsc:partner-portal |
| U3-receiver-input-checks | none | src/partner-receiver/src/settings.ts, src/partner-receiver/src/app.ts, src/partner-receiver/tests/unit/test-req-1303-receiver-input-checks.test.ts | 1 | none | vitest:partner-receiver, tsc:partner-receiver |
| U4-bff-settings-and-summary | none | src/partner-bff/src/settings.ts, src/partner-bff/src/receiver-client.ts, src/partner-bff/src/app.ts, src/partner-bff/tests/unit/test-req-1304-bff-settings-and-summary.test.ts | 1 | none | vitest:partner-bff, tsc:partner-bff |
| U5-living-docs | U1-core-api-event-outbox, U2-portal-svix-consistency, U3-receiver-input-checks, U4-bff-settings-and-summary | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/risk.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, docs/architecture-overview.md, docs/api-index.md, docs/component-registry.md, product.yml | 2 | The docs, test counts, and versions record what U1 to U4 built | none |

Batch 1 runs one unit per workspace, so no two units share a file, a Vitest run, or a type check. Each unit drives its service with Fastify `inject` and a fake Svix or fake fetch, so no unit opens a port. No unit writes `package-lock.json`, because no dependency changes. U5 runs alone after them, since it records their test counts.

## Unit notes

- U1: `close()` reads an `inFlightBatch` that `drain` sets before `sendBatch` and clears after it. The count is `queue.length` plus that batch, with no event in both.
- U1: `close()` ends the spans of queued events only. The drain loop still ends the aborted batch's spans, as the present comment says, so each span ends once.
- U1: `newEvent(type, data, occurredAt)` takes the time as its third argument. Each create route passes `createdAt`, each update and status change passes `updatedAt`, and each delete reads `new Date().toISOString()` once.
- U1: A1 edits `data-contract.md` lines 100 and 118, the `risk.md` row on order across batches, and the `outbox.ts` comments at lines 96 and 209. The test reads `data-contract.md`.
- U2: `RESERVED_HEADERS` gains the nine names in lower case, and `RESERVED_PREFIXES` gains `x-amzn-`. The comment names Svix v1.105.0 as the source.
- U2: the auth route writes metadata, then headers. A header failure calls `setEndpointMetadata` with `endpoint.metadata`, then rethrows the first error.
- U2: onboarding wraps `setApplicationMetadata` and calls `deleteApplication` on failure, then rethrows. An undo failure logs `webhook service undo failed` with the operation and Svix status.
- U2: `fake-svix.ts` gains `deleteApplication`, `failNextEndpointMetadataWrite`, and `failNextApplicationMetadataWrite`. The contract takes the 502 and version 0.12.0 from `plan/current/openapi-spec.yaml`.
- U3: `loadSettings` builds `new Webhook(signingSecret)` in a `try` block and throws the fixed message on any error. The SDK message never reaches the thrown error.
- U3: the delivery route tests the timestamp header against `/^[0-9]{1,12}$/` after `verifier.verify` and before the `svix-id` check. A miss throws `invalid` with the `svix-timestamp` detail.
- U4: `absoluteHttpUrl` gains a user part test for `RECEIVER_URL`. `listEvents` takes `refusedIsInvalid` as a third argument, true for `listWebhooks` and false for `getSummary`.
- U5: each changed `component.yml` moves to 0.12.0 and gains its new test counts. `product.yml` derives 0.12.0 under `max-component-version`.
- U5: the portal docs name the new reserved names, the auth change order, and the event types 502. The receiver docs and `docs/architecture-overview.md` name the new check order.
- U5: the `core-api` interface contract names the close count and the event time. The BFF interface contract names the URL check and the summary mapping.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix v1.105.0 refuses only the probed names in common use | Another name still gets 502, and a later round finds it |
| A-002 | A Svix call that undoes a failed step succeeds | The portal logs the failed undo and returns 502 |
| A-003 | The Svix SDK `Webhook` constructor throws for every body its verify step cannot use | U3 decodes the body with the SDK base64 helper instead |
| A-004 | Every test secret in the suites is valid base64 | A suite fails at start, and its unit updates the secret |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
