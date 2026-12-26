# Execution Plan - Test-and-fix round 5

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000051-test-round-5
**Version:** 0.14.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1501-strict-uuid-ids.md](requirements/req-1501-strict-uuid-ids.md) | A plain 36-character `uuid` format in both validators (A1) |
| [req-1502-bounded-queue-and-stop.md](requirements/req-1502-bounded-queue-and-stop.md) | A limit on each SQS call, and one stop rule in six services (B1, backlog 0000055) |
| [req-1503-same-errors-everywhere.md](requirements/req-1503-same-errors-everywhere.md) | The raw error handler and the early 404 in the services that lack them (B2, B5) |
| [req-1504-settings-that-can-work.md](requirements/req-1504-settings-that-can-work.md) | Start checks for `HOST`, `SVIX_SERVER_URL`, and each token (B3, B7, B8) |
| [req-1505-portal-request-bodies.md](requirements/req-1505-portal-request-bodies.md) | Strict UTF-8 and calls with no body in the portal (B4, B6) |
| [req-1506-portal-lost-replies.md](requirements/req-1506-portal-lost-replies.md) | An undo by a random `uid` after a lost create reply, and a log line for each failed undo (B9, C1, C3) |
| [req-1507-site-fetch-limit.md](requirements/req-1507-site-fetch-limit.md) | A 10 s limit on each page fetch (backlog 0000055) |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1501 AC-1, AC-2, and AC-3 |
| AC-2 | REQ-1502 AC-1, AC-2, and AC-3 |
| AC-3 | REQ-1503 AC-1, AC-2, and AC-3 |
| AC-4 | REQ-1504 AC-1, AC-2, and AC-3 |
| AC-5 | REQ-1505 AC-1, AC-2, and AC-3 |
| AC-6 | REQ-1506 AC-1, AC-2, and AC-3 |
| AC-7 | REQ-1507 AC-1, AC-2, and AC-3 |

The happy path maps to all seven requirements. The first-run path maps to REQ-1504, and the error path to REQ-1502 and REQ-1506. The cross-session path needs no requirement, because no stored record changes meaning.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-1501 | Vitest | `src/core-api/tests/unit/test-req-1501-strict-uuid-ids.test.ts` |
| REQ-1501 | Vitest | `src/api-events/tests/unit/test-req-1501-strict-uuid-ids.test.ts` |
| REQ-1502 | Vitest | `src/core-api/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1502 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1502 | Vitest | `src/partner-portal/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1502 | Vitest | `src/partner-receiver/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1502 | Vitest | `src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1502 | Vitest | `src/partner-site/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts` |
| REQ-1503 | Vitest | `src/core-api/tests/unit/test-req-1503-same-errors-everywhere.test.ts` |
| REQ-1503 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1503-same-errors-everywhere.test.ts` |
| REQ-1503 | Vitest | `src/partner-portal/tests/unit/test-req-1503-same-errors-everywhere.test.ts` |
| REQ-1503 | Vitest | `src/partner-receiver/tests/unit/test-req-1503-same-errors-everywhere.test.ts` |
| REQ-1503 | Vitest | `src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts` |
| REQ-1504 | Vitest | `src/core-api/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1504 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1504 | Vitest | `src/partner-portal/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1504 | Vitest | `src/partner-receiver/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1504 | Vitest | `src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1504 | Vitest | `src/partner-site/tests/unit/test-req-1504-settings-that-can-work.test.ts` |
| REQ-1505 | Vitest | `src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts` |
| REQ-1506 | Vitest | `src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts` |
| REQ-1507 | Vitest | `src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | No regression | Every test that passed at the baseline still passes: 896 unit and 81 system tests | The clean-clone suite at P3 |
| NFR-002 | Reliability | Stop time | Each service closes within 2000 ms with an idle keep-alive client and a silent socket | REQ-1502 AC-3, in six services |
| NFR-003 | Reliability | Hung SQS call | A receive that never answers fails within `SQS_WAIT_SECONDS` plus 6 s | REQ-1502 AC-1 |
| NFR-004 | Usability | Page wait | A page fetch with no reply shows the error text within 11 s | REQ-1507 AC-1 |
| NFR-005 | Performance | `core-api` read latency | p95 under 100 ms, as the `core-api` NFR-001 sets | `src/core-api/tests/system/nfr-001-latency.spec.ts`, unchanged |
| NFR-006 | Security | Safe error text | 0 start errors, log lines, or raw replies that hold a secret or request bytes | REQ-1503 AC-1, REQ-1504, and REQ-1506 AC-3 |

The design sets no scalability target, so this plan sets none.

## API Summary

No contract changes, so the run writes no `openapi-spec.yaml`. Each fix gives a status the contract already lists, or answers before routing. The Svix `uid` never reaches a client.

| Method | Path | Change | Requirement |
|--------|------|--------|-------------|
| any | `/api/v1/*` with an id (core-api) | A `urn:uuid:` prefix gets 400 | REQ-1501 |
| any | any route (core-api, dispatcher, portal) | Malformed raw HTTP gets 400 in the envelope with `nosniff` | REQ-1503 |
| any | unknown route (portal, BFF, receiver) | 404 before the body parser, whatever the body | REQ-1503 |
| POST, PUT | portal routes with a body | Text that is not UTF-8 gets 400 | REQ-1505 |
| POST, DELETE | `/v1/partners/{partnerId}/token`, `/v1/endpoints/{endpointId}` (portal) | An empty JSON body reads as no body | REQ-1505 |
| POST | `/v1/partners`, `/v1/endpoints` (portal) | A 502 leaves no leftover | REQ-1506 |

No other conditional artefact applies. No service changes its deploy shape or its list of settings, so no operational model applies. No target or spend changes, so no SLO or cost model applies. No schema changes, so no migration proposal applies.

## Component Interactions

```mermaid
flowchart LR
    C[client] -->|REST, plain UUIDs| A[core-api]
    A -->|validateEvent| E[api-events]
    Q[SQS] -->|receive, bounded| D[webhook-dispatcher]
    D -->|one try, 5 s| S[Svix]
    P[partner] -->|REST, UTF-8 only| PO[partner-portal]
    PO -->|create with uid, delete by uid| S
    B[browser] -->|page script| SI[partner-site]
    B -->|fetch, 10 s| BF[partner-bff]
    BF -->|GET| R[partner-receiver]
    S -->|webhook| R
```

## Test impact

The scan grepped `src/*/tests` for each cause:

- Ids: `urn:`, `uuid`, and `validateEvent`.
- Stop: `.close()`, `stop()`, `SIGTERM`, and `keep-alive`.
- Errors: `clientError`, `node:net`, `No such route`, `NOT_FOUND`, and 413.
- Settings: `HOST`, `SVIX_SERVER_URL`, each token name, and `EVENTS_PUBLISHER`.
- Portal: `createEndpoint`, `createApplication`, `setOutage`, `failNext`, and `undo failed`.
- Site: `createContext`, `app.js`, and `setTimeout`.

No path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Output change | none found for a test that sends or expects a `urn:uuid:` id | U1-core-api |
| Output change | `src/core-api/tests/unit/test-req-004-publisher-settings.test.ts` line 54 expects `EVENTS_PUBLISHER`, `none`, and `eventbridge` in the message. The new text keeps all three. No edit | U1-core-api |
| Output change | `src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts` lines 194 to 250 cover `HOST` and the port in use. `server.ts` does not change. No edit | U1-core-api |
| Output change | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts` lines 106 to 180 send an empty body and a 2 MB body. Each keeps its reply. No edit | U1-core-api |
| Public interface change | `src/core-api/tests/unit/test-req-002-event-emission.test.ts` line 86 calls `validateEvent` on events with plain ids. No edit | U2-api-events |
| Output change | none found for an `api-events` test that uses another id form | U2-api-events |
| Public interface change | `src/webhook-dispatcher/tests/unit/test-req-302-sqs-consumer.test.ts` lines 56 and 207 use a `receive` of two arguments and expect `[[10, 20]]`. The third argument is optional and the fake ignores it. No edit | U3-dispatcher |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-302-sqs-consumer.test.ts` lines 259 to 290 expect one error line and waits of `[1000]`, with `stop()` called inside `receive`. The injected `sleep` keeps its one argument. No edit | U3-dispatcher |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts` lines 112 to 215 throw odd values after `stop()`. The loop must still log each fault that is not the abort. No edit | U3-dispatcher |
| Public interface change | `src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts` line 190 calls `receive(10, 0)` with no signal. No edit | U3-dispatcher |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-304-dispatcher-settings-and-health.test.ts` lines 51 to 88 expect the variable name in each error and no token. No edit | U3-dispatcher |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts` lines 73 to 110 expect 404 and an ended span for a long path. No edit | U3-dispatcher |
| Public interface change | `src/partner-portal/tests/unit/fake-svix.ts` must take the `uid`, delete by it, and apply a create late or with no reply. Edit | U4-portal |
| Public interface change | `src/partner-portal/tests/unit/test-req-403-partner-auth.test.ts` line 166 and `src/partner-portal/tests/unit/test-req-402-partner-onboarding.test.ts` lines 248 and 325 call `createApplication` with two arguments. The fake keeps its third one optional. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts` lines 82 to 108 expect one connection and one request at the 502. The undo starts 1 s after a timeout. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-1302-portal-svix-consistency.test.ts` lines 171 to 230 expect one undo line where both calls fail, and none otherwise. A restore after a failed metadata write must log only its own failure. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-404-endpoint-registration.test.ts` lines 764 to 840 and 869 cover a failed undo and an outage on create. Each keeps its 502, and `app.close` ends the undo. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-402-partner-onboarding.test.ts` line 410 covers an outage on create. The first undo try fails at once. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-401-portal-settings-and-health.test.ts` lines 150 to 187 and 278 cover the settings errors and an unknown route. No edit | U4-portal |
| Output change | `src/partner-portal/tests/unit/test-req-1204-framework-error-envelopes.test.ts` lines 70 to 135 cover router errors and log entries. The early 404 must keep them. No edit | U4-portal |
| Output change | `src/partner-receiver/tests/unit/test-req-503-repeat-and-schema-checks.test.ts` lines 303 to 356 expect 413 on `/webhooks`. A known route keeps its limit. No edit | U5-receiver |
| Output change | `src/partner-receiver/tests/unit/test-req-501-receiver-settings-and-health.test.ts` lines 197 to 290 expect the missing-value messages. Those checks run first. No edit | U5-receiver |
| Output change | `src/partner-receiver/tests/unit/test-req-1405-raw-http-errors.test.ts` lines 40 to 180 cover the raw errors and a missing `Host`. That hook stays first. No edit | U5-receiver |
| Output change | `src/partner-bff/tests/unit/test-req-505-bff-views.test.ts` lines 230 to 275 load `HOST` 0.0.0.0 and the URL and token errors. Each value stays valid or keeps its message. No edit | U6-bff |
| Output change | `src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts` lines 60 to 160 cover the raw errors. The early 404 comes after the `Host` hook. No edit | U6-bff |
| Output change | `src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts` line 124 runs the page with only `document`, `fetch`, and `URLSearchParams`. The page now needs `AbortController`, `setTimeout`, and `clearTimeout`. Edit | U7-site |
| Output change | `src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts` lines 118, 195, and 308 to 318 load `HOST` 0.0.0.0 and ban `setTimeout(` with a text argument. The page passes a function. No edit | U7-site |
| Output change | none found for a system spec that counts on a socket across a stop. `src/end-to-end/tests/system/support.ts` line 159 kills a child 5 s after `SIGTERM`, above the 2 s bound | U3-dispatcher |
| New test file | `src/core-api/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U1-core-api |
| New test file | `src/api-events/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U2-api-events |
| New test file | `src/webhook-dispatcher/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U3-dispatcher |
| New test file | `src/partner-portal/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U4-portal |
| New test file | `src/partner-receiver/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U5-receiver |
| New test file | `src/partner-bff/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U6-bff |
| New test file | `src/partner-site/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U7-site |

## Branch-point reads

Base: `origin/main` at `6f4dfb0`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/validator.ts | 12729a1 | U1-core-api |
| src/core-api/src/app.ts | 6f4dfb0 | U1-core-api |
| src/core-api/src/stop-rule.ts | new | U1-core-api |
| src/core-api/src/events/settings.ts | 4fdcae2 | U1-core-api |
| src/core-api/tests/unit/test-req-1501-strict-uuid-ids.test.ts | new | U1-core-api |
| src/core-api/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U1-core-api |
| src/core-api/tests/unit/test-req-1503-same-errors-everywhere.test.ts | new | U1-core-api |
| src/core-api/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U1-core-api |
| src/api-events/src/validator.ts | 4fdcae2 | U2-api-events |
| src/api-events/tests/unit/test-req-1501-strict-uuid-ids.test.ts | new | U2-api-events |
| src/webhook-dispatcher/src/app.ts | 6f4dfb0 | U3-dispatcher |
| src/webhook-dispatcher/src/stop-rule.ts | new | U3-dispatcher |
| src/webhook-dispatcher/src/consumer.ts | 6f4dfb0 | U3-dispatcher |
| src/webhook-dispatcher/src/sqs-api.ts | 47ad832 | U3-dispatcher |
| src/webhook-dispatcher/src/settings.ts | 67185f2 | U3-dispatcher |
| src/webhook-dispatcher/src/server.ts | 47ad832 | U3-dispatcher |
| src/webhook-dispatcher/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U3-dispatcher |
| src/webhook-dispatcher/tests/unit/test-req-1503-same-errors-everywhere.test.ts | new | U3-dispatcher |
| src/webhook-dispatcher/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U3-dispatcher |
| src/partner-portal/src/app.ts | 17b9d3f | U4-portal |
| src/partner-portal/src/stop-rule.ts | new | U4-portal |
| src/partner-portal/src/settings.ts | 8b6018b | U4-portal |
| src/partner-portal/src/server.ts | 47ad832 | U4-portal |
| src/partner-portal/src/svix-port.ts | 17b9d3f | U4-portal |
| src/partner-portal/src/svix-api.ts | 6f4dfb0 | U4-portal |
| src/partner-portal/src/undo.ts | new | U4-portal |
| src/partner-portal/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U4-portal |
| src/partner-portal/tests/unit/test-req-1503-same-errors-everywhere.test.ts | new | U4-portal |
| src/partner-portal/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U4-portal |
| src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts | new | U4-portal |
| src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts | new | U4-portal |
| src/partner-portal/tests/unit/fake-svix.ts | 17b9d3f | U4-portal |
| src/partner-receiver/src/app.ts | 6f4dfb0 | U5-receiver |
| src/partner-receiver/src/stop-rule.ts | new | U5-receiver |
| src/partner-receiver/src/settings.ts | 17b9d3f | U5-receiver |
| src/partner-receiver/src/server.ts | 47ad832 | U5-receiver |
| src/partner-receiver/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U5-receiver |
| src/partner-receiver/tests/unit/test-req-1503-same-errors-everywhere.test.ts | new | U5-receiver |
| src/partner-receiver/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U5-receiver |
| src/partner-bff/src/app.ts | 6f4dfb0 | U6-bff |
| src/partner-bff/src/stop-rule.ts | new | U6-bff |
| src/partner-bff/src/settings.ts | 17b9d3f | U6-bff |
| src/partner-bff/src/server.ts | 47ad832 | U6-bff |
| src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U6-bff |
| src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts | new | U6-bff |
| src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U6-bff |
| src/partner-site/public/app.js | 6f4dfb0 | U7-site |
| src/partner-site/src/app.ts | 6f4dfb0 | U7-site |
| src/partner-site/src/stop-rule.ts | new | U7-site |
| src/partner-site/src/settings.ts | e30a255 | U7-site |
| src/partner-site/src/server.ts | 47ad832 | U7-site |
| src/partner-site/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts | new | U7-site |
| src/partner-site/tests/unit/test-req-1504-settings-that-can-work.test.ts | new | U7-site |
| src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts | new | U7-site |
| src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts | 6f4dfb0 | U7-site |
| src/api-events/component.yml | 4fdcae2 | U8-living-docs |
| src/api-events/docs/interface-contract.md | 4fdcae2 | U8-living-docs |
| src/api-events/docs/quirks.md | 4fdcae2 | U8-living-docs |
| src/api-events/docs/risk.md | 4fdcae2 | U8-living-docs |
| src/api-events/docs/test-coverage.md | 4fdcae2 | U8-living-docs |
| src/core-api/component.yml | 6f4dfb0 | U8-living-docs |
| src/core-api/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/core-api/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/core-api/docs/risk.md | 6f4dfb0 | U8-living-docs |
| src/core-api/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| src/webhook-dispatcher/component.yml | 6f4dfb0 | U8-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/webhook-dispatcher/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/webhook-dispatcher/docs/risk.md | 6f4dfb0 | U8-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| src/partner-portal/component.yml | 6f4dfb0 | U8-living-docs |
| src/partner-portal/docs/data-contract.md | 8b6018b | U8-living-docs |
| src/partner-portal/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/partner-portal/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/partner-portal/docs/risk.md | 6f4dfb0 | U8-living-docs |
| src/partner-portal/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| src/partner-receiver/component.yml | 6f4dfb0 | U8-living-docs |
| src/partner-receiver/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/partner-receiver/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/partner-receiver/docs/risk.md | 17b9d3f | U8-living-docs |
| src/partner-receiver/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| src/partner-bff/component.yml | 6f4dfb0 | U8-living-docs |
| src/partner-bff/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/partner-bff/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/partner-bff/docs/risk.md | 6e946a1 | U8-living-docs |
| src/partner-bff/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| src/partner-site/component.yml | 6f4dfb0 | U8-living-docs |
| src/partner-site/docs/interface-contract.md | 6f4dfb0 | U8-living-docs |
| src/partner-site/docs/quirks.md | 6f4dfb0 | U8-living-docs |
| src/partner-site/docs/risk.md | e30a255 | U8-living-docs |
| src/partner-site/docs/test-coverage.md | 6f4dfb0 | U8-living-docs |
| docs/architecture-overview.md | 6f4dfb0 | U8-living-docs |
| product.yml | 6f4dfb0 | U8-living-docs |
| plan/backlog/0000055-round-4-open-findings/entry.md | 6f4dfb0 | U8-living-docs |
| plan/backlog/index.md | 6f4dfb0 | U8-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api | none | src/core-api/src/validator.ts, src/core-api/src/app.ts, src/core-api/src/stop-rule.ts, src/core-api/src/events/settings.ts, src/core-api/tests/unit/test-req-1501-strict-uuid-ids.test.ts, src/core-api/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/core-api/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/core-api/tests/unit/test-req-1504-settings-that-can-work.test.ts | 1 | none | vitest:core-api, tsc:core-api |
| U2-api-events | none | src/api-events/src/validator.ts, src/api-events/tests/unit/test-req-1501-strict-uuid-ids.test.ts | 1 | none | vitest:api-events, tsc:api-events |
| U3-dispatcher | none | src/webhook-dispatcher/src/app.ts, src/webhook-dispatcher/src/stop-rule.ts, src/webhook-dispatcher/src/consumer.ts, src/webhook-dispatcher/src/sqs-api.ts, src/webhook-dispatcher/src/settings.ts, src/webhook-dispatcher/src/server.ts, src/webhook-dispatcher/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/webhook-dispatcher/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/webhook-dispatcher/tests/unit/test-req-1504-settings-that-can-work.test.ts | 1 | none | vitest:webhook-dispatcher, tsc:webhook-dispatcher |
| U4-portal | none | src/partner-portal/src/app.ts, src/partner-portal/src/stop-rule.ts, src/partner-portal/src/settings.ts, src/partner-portal/src/server.ts, src/partner-portal/src/svix-port.ts, src/partner-portal/src/svix-api.ts, src/partner-portal/src/undo.ts, src/partner-portal/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/partner-portal/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/partner-portal/tests/unit/test-req-1504-settings-that-can-work.test.ts, src/partner-portal/tests/unit/test-req-1505-portal-request-bodies.test.ts, src/partner-portal/tests/unit/test-req-1506-portal-lost-replies.test.ts, src/partner-portal/tests/unit/fake-svix.ts | 1 | none | vitest:partner-portal, tsc:partner-portal |
| U5-receiver | none | src/partner-receiver/src/app.ts, src/partner-receiver/src/stop-rule.ts, src/partner-receiver/src/settings.ts, src/partner-receiver/src/server.ts, src/partner-receiver/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/partner-receiver/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/partner-receiver/tests/unit/test-req-1504-settings-that-can-work.test.ts | 1 | none | vitest:partner-receiver, tsc:partner-receiver |
| U6-bff | none | src/partner-bff/src/app.ts, src/partner-bff/src/stop-rule.ts, src/partner-bff/src/settings.ts, src/partner-bff/src/server.ts, src/partner-bff/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/partner-bff/tests/unit/test-req-1503-same-errors-everywhere.test.ts, src/partner-bff/tests/unit/test-req-1504-settings-that-can-work.test.ts | 1 | none | vitest:partner-bff, tsc:partner-bff |
| U7-site | none | src/partner-site/public/app.js, src/partner-site/src/app.ts, src/partner-site/src/stop-rule.ts, src/partner-site/src/settings.ts, src/partner-site/src/server.ts, src/partner-site/tests/unit/test-req-1502-bounded-queue-and-stop.test.ts, src/partner-site/tests/unit/test-req-1504-settings-that-can-work.test.ts, src/partner-site/tests/unit/test-req-1507-site-fetch-limit.test.ts, src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts | 1 | none | vitest:partner-site, tsc:partner-site |
| U8-living-docs | U1-core-api, U2-api-events, U3-dispatcher, U4-portal, U5-receiver, U6-bff, U7-site | src/api-events/component.yml, src/api-events/docs/interface-contract.md, src/api-events/docs/quirks.md, src/api-events/docs/risk.md, src/api-events/docs/test-coverage.md, src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/webhook-dispatcher/docs/risk.md, src/webhook-dispatcher/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/data-contract.md, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/risk.md, src/partner-receiver/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/risk.md, src/partner-bff/docs/test-coverage.md, src/partner-site/component.yml, src/partner-site/docs/interface-contract.md, src/partner-site/docs/quirks.md, src/partner-site/docs/risk.md, src/partner-site/docs/test-coverage.md, docs/architecture-overview.md, product.yml, plan/backlog/0000055-round-4-open-findings/entry.md, plan/backlog/index.md | 2 | The docs, test counts, and versions record what U1 to U7 built | none |

Batch 1 runs seven units, one per workspace, as the human asked for parallel subagents. No two units share a file, a Vitest run, or a type check. Each socket test listens on port 0 on loopback. No unit writes `package-lock.json`, because no dependency changes.

U1 and U2 stay independent. One `core-api` test, and the dispatcher and receiver sources, load `api-events` at run time through the workspace link. Every event in those tests holds a plain id, so each result is the same before and after U2. A unit that meets an `api-events` import error while U2 saves runs its test again (R-011).

U8 runs alone after them, since it records their test counts.

## Unit notes

Every unit:

- Each fix starts with a failing test. The scripts under the session scratch folder `round5/` hold the exact probe requests.
- Before the unit ends, it greps its workspace for other copies of each bug pattern it fixes. It fixes a copy that the requirement covers, and reports any other.
- A test that starts `src/server.ts` sets every variable itself and passes no AWS credential variable on.
- No reply, log line, or start error holds a token, a URL value, or request bytes.

The stop rule, in U1, U3, U4, U5, U6, and U7:

- `src/stop-rule.ts` exports `addStopRule(app)`, and `buildApp` calls it before any other hook. `Fastify` also takes `return503OnClosing: false`.
- A `preClose` hook marks the stop. A root `onSend` hook then sets `connection: close`.
- `app.server.on('request')` adds to a count, and `res.once('close')` takes one off. After 250 ms at zero, the rule calls `app.server.closeAllConnections()`.
- An 8 s timer makes the same call whatever the count. An `onClose` hook clears each timer, and each uses `unref()`.
- The rule adds no route and no log line. A test covers an idle socket, a silent socket, and a reply in flight.

By unit:

- U1: register the format with `ajv.addFormat('uuid', ...)` after `addFormats`. Grep for other `format` names that take a prefix, such as `uri`.
- U1: the raw error handler copies `answerClientError` from the BFF. The missing `Host` hook goes before `createAuthHook`, and its reply sets `nosniff` itself.
- U1: the `EVENTS_PUBLISHER` message drops the value. Grep `src/` for other messages that hold a variable's value.
- U2: change the source in one save, because other units import it. Every event type shares one `id` format, so one test per position is enough.
- U3: `createQueueApi` gives each call an `AbortController`, a timer, and a race, as `withDeadline` does in the `core-api` outbox. Clear the timer when the call ends.
- U3: `receive(max, waitSeconds, signal?)` also aborts on the stop signal. The loop skips the error line only when its own stop caused the abort.
- U3: do not use the `requestTimeout` client option. It bounds each try and misses a stalled body (ADR-0041).
- U3: the injected `sleep` keeps its signature. The loop races it against the stop signal.
- U3: event type registration runs before the listen call. The `HOST` start test needs a Svix stand-in that answers each registry call.
- U3: the raw error handler and the `Host` hook go on the root app, before the routes scope. The span still ends.
- U4: `src/undo.ts` holds the tries, the timers, and the list of open undos. `buildApp` takes `undoWaitsMs`, with a default of `[0, 1000, 5000, 15000]` after the failure.
- U4: `UpstreamError` needs to tell a timeout from other faults. Keep the SDK cause name on it, and never log the cause text.
- U4: `deleteEndpoint` and `deleteApplication` return `false` for a 404 already. The undo reads `false` as not found yet, and `true` as done. After the last `false`, it logs the `webhook service create unconfirmed` warning.
- U4: the undo runs outside the request, so it logs through `request.log` captured at the start. It adds `partnerId` for an endpoint only.
- U4: the `uid` never goes into a reply. A partner cannot use it, because the routes accept only `ep_` and `app_` ids.
- U4: `registerEndpoint` takes the logger, and its delete goes through `undoQuietly`. Grep for `.catch(() =>` in the other routes.
- U4: move the first metadata write of the auth `PUT` inside its `try` block. A 4xx failure starts no restore.
- U4: the JSON parser copies `core-api` and keeps `secure-json-parse` through `app.getDefaultJsonParser('error', 'error')`. An empty body calls `done(null, undefined)`.
- U4: the early 404 is a root `onRequest` hook, so it runs before the token check of each route.
- U5: grep `src/settings.ts` for each auth value, not only the read token. Copy the patterns, since no service imports another.
- U5: a known route keeps 413 for a large body. The early 404 comes after the `Host` hook.
- U6: the `RECEIVER_URL` check stays as REQ-1304 sets it. The BFF overwrites the query on each call, so a query there breaks nothing.
- U7: `readJson` uses `AbortController` and `setTimeout`, not `AbortSignal.timeout`, so a fake clock can drive it. The timer covers `response.json()`.
- U7: add the new names to the `/* global */` comment. In a real browser, `/config.json` can fail before any refresh, so check that path as well.
- U8: each changed `component.yml` moves to 0.14.0 and gains its new test counts. `product.yml` derives 0.14.0 under `max-component-version`.
- U8: the portal `data-contract.md` names the random Svix `uid` on each new application and endpoint. Older records hold none and need none.
- U8: the portal `quirks.md` states the leftover that can remain (ADR-0042). The dispatcher `quirks.md` states the limits and the slow last batch (ADR-0041).
- U8: `docs/architecture-overview.md` line 84 gains `webhook-dispatcher` in its `fastify` row.
- U8: delete `plan/backlog/0000055-round-4-open-findings/entry.md` with `git rm`. Run `node ravintio-north-star/scripts/backlog-index.mjs`, and put both paths in one commit.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix v1.105.0 deletes an endpoint and an application by `uid` | The undo logs a failure for each lost reply, and U4 reads the id by `uid` first |
| A-002 | An abort signal ends an SDK call with its retries and its body | The race in U3 still ends the wait |
| A-003 | `closeAllConnections` closes a socket that has sent no request, as the P1 test showed | U1, and U3 to U7 track sockets by hand, as the server `connection` event allows |
| A-004 | No test holds a setting that the new checks refuse | The owning unit changes the test value, not the rule |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
