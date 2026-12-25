# Execution Plan - Test-and-fix round 4

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000050-test-round-4
**Version:** 0.13.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-1401-core-api-input-and-settings.md](requirements/req-1401-core-api-input-and-settings.md) | The charset and fatal UTF-8 checks, the early 404, and the `PORT` and `HOST` rules (A1, A3, B1, B2) |
| [req-1402-bounded-svix-calls.md](requirements/req-1402-bounded-svix-calls.md) | One Svix try of at most 5 s in the dispatcher and the portal (A2, backlog 0000054) |
| [req-1403-dispatcher-robustness.md](requirements/req-1403-dispatcher-robustness.md) | The dispatcher early 404 and a poll loop that survives any thrown value (A3, A4) |
| [req-1404-site-late-replies.md](requirements/req-1404-site-late-replies.md) | Each site reply counts only while its request is the latest, and an error cancels every open request (C1, C2) |
| [req-1405-raw-http-errors.md](requirements/req-1405-raw-http-errors.md) | A client error handler in the site, the BFF, and the receiver (C3) |

The brief criteria map to the requirements as follows.

| Brief criterion | Requirement |
|-----------------|-------------|
| AC-1 | REQ-1401 AC-1 and AC-2 |
| AC-2 | REQ-1401 AC-3 |
| AC-3 | REQ-1402 AC-1, AC-2, and AC-3 |
| AC-4 | REQ-1403 AC-1, AC-2, and AC-3 |
| AC-5 | REQ-1404 AC-1, AC-2, and AC-3 |
| AC-6 | REQ-1405 AC-1, AC-2, and AC-3 |

The brief happy path and error path map to all five requirements. The first-run path maps to REQ-1401 AC-3. The cross-session path needs no requirement, because no stored shape changes.

## Tests per requirement

| Requirement | Suite | File |
|-------------|-------|------|
| REQ-1401 | Vitest | `src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts` |
| REQ-1402 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1402-bounded-svix-calls.test.ts` |
| REQ-1402 | Vitest | `src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts` |
| REQ-1403 | Vitest | `src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts` |
| REQ-1404 | Vitest | `src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts` |
| REQ-1405 | Vitest | `src/partner-site/tests/unit/test-req-1405-raw-http-errors.test.ts` |
| REQ-1405 | Vitest | `src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts` |
| REQ-1405 | Vitest | `src/partner-receiver/tests/unit/test-req-1405-raw-http-errors.test.ts` |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Reliability | No regression | Every test that passed at the baseline still passes: 834 unit and 81 system tests | The clean-clone suite at P3 |
| NFR-002 | Performance | Svix call time | A Svix call that never answers fails within 6000 ms, with 1 request sent | REQ-1402 AC-1 and AC-2 |
| NFR-003 | Performance | `core-api` read latency | p95 under 100 ms, as the `core-api` NFR-001 sets | `src/core-api/tests/system/nfr-001-latency.spec.ts`, unchanged |
| NFR-004 | Security | Safe error replies | 0 raw error replies without `nosniff`, and 0 that hold request bytes | REQ-1405 AC-1 and AC-2 |
| NFR-005 | Security | Loopback default | `core-api` binds 127.0.0.1 for an unset or empty `HOST` | REQ-1401 AC-3 |

The design sets no availability or scalability target, so this plan sets none.

## API Summary

No contract changes, so the run writes no `openapi-spec.yaml`. Each fix brings a reply into line with a status the contract already lists, or answers before routing.

| Method | Path | Change | Requirement |
|--------|------|--------|-------------|
| POST, PUT, PATCH | `/api/v1/*` (core-api) | A foreign charset or a bad UTF-8 byte gets 400 | REQ-1401 |
| any | unknown route (core-api, dispatcher) | 404 before the body parser, whatever the body | REQ-1401, REQ-1403 |
| any | any route (site, BFF, receiver) | Malformed raw HTTP gets 400 in the service envelope with `nosniff` | REQ-1405 |
| POST | `/v1/partners` and every other Svix-backed portal route | A hung Svix gives 502 within 6 s | REQ-1402 |

No other conditional artefact applies. No service changes its deploy shape or settings list, so no operational model applies. `core-api` checks two existing settings more strictly. No target or spend changes, so no SLO or cost model applies. No schema changes, so no migration proposal applies.

## Data Model Summary

No entity, field, or owner changes.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Customer, product, category, order | core-api, in memory | as today | No altered text reaches the store |
| Dispatch message | webhook-dispatcher, in SQS | `messageId`, `receiptHandle` | Kept for redelivery on a failed single try |

## Component Interactions

```mermaid
flowchart LR
    C[client] -->|REST, UTF-8 only| A[core-api]
    Q[SQS] -->|receive, any fault logged| D[webhook-dispatcher]
    D -->|one try, 5 s| S[Svix]
    P[partner] -->|REST| PO[partner-portal]
    PO -->|one try, 5 s| S
    B[browser] -->|page script, latest reply only| SI[partner-site]
    B -->|fetch| BF[partner-bff]
    BF -->|GET| R[partner-receiver]
```

## Test impact

The scan grepped `src/*/tests` for each cause. For `core-api` it grepped `charset`, `latin1`, `utf-16`, `FFFD`, `PORT`, `HOST`, `server.ts`, `No such route`, `{bad`, and unknown paths. For the dispatcher it grepped `requestTimeout`, `createSvixApis`, `numRetries`, `svix-retry`, `poll failed`, `waits`, and `NOT_FOUND`. For the portal it grepped `requestTimeout`, `createPortalSvix`, `svix-api`, and stubs that answer 5xx. For the site it grepped `latestList`, `latestDetail`, `latestSummary`, `late`, `app.js`, `431`, and `node:net`. For the BFF and the receiver it grepped `clientError`, `431`, `HTTP/1.1`, and `node:net`. No path move, workflow edit, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | `src/core-api/tests/system/req-004-api-key-auth.spec.ts` line 41 starts `src/server.ts` with `PORT: '0'` and no key. The key check stays first, so the start still fails on `CORE_API_KEYS`. No edit | U1-core-api-input-and-settings |
| Output change | `src/core-api/tests/unit/test-req-005-contract-parity.test.ts` line 120 expects 404 for an unknown route with no body. The early 404 gives the same reply. No edit | U1-core-api-input-and-settings |
| Output change | `src/core-api/tests/unit/test-req-1101-core-api-request-edges.test.ts` lines 106 to 180 send UTF-8 JSON, an empty body, no content type, and a 2 MB body to real routes. Each keeps its reply. No edit | U1-core-api-input-and-settings |
| Output change | none found for a `core-api` test that sends a charset or non-UTF-8 bytes | U1-core-api-input-and-settings |
| Public interface change | `src/webhook-dispatcher/tests/unit/test-req-802-event-trace.test.ts` lines 208 and 243 call `createSvixApis` against a stand-in that answers 202 or 400. Neither status retries. No edit | U2-dispatcher-svix-and-robustness |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-301-event-type-registry.test.ts` line 76 counts 5 registry tries on a fake API. The registry loop stays. No edit | U2-dispatcher-svix-and-robustness |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-302-sqs-consumer.test.ts` lines 262 to 290 expect one error line and waits `[1000]` after an `Error` from `receive`. The message rule keeps that line. No edit | U2-dispatcher-svix-and-robustness |
| Output change | `src/webhook-dispatcher/tests/unit/test-req-1204-framework-error-envelopes.test.ts` lines 73 to 110 expect 404 `NOT_FOUND` for a long path, no error line, and a span that ends with 404. The early 404 hook must keep all three. No edit | U2-dispatcher-svix-and-robustness |
| Public interface change | `src/partner-portal/tests/unit/test-req-803-partner-services.test.ts` line 139 calls `createPortalSvix` against a stub that answers 401. A 4xx never retries. No edit | U3-portal-bounded-svix |
| Output change | none found for a portal test that expects an SDK retry or a 5xx stub | U3-portal-bounded-svix |
| Output change | `src/partner-site/tests/unit/test-req-601-site-settings-and-headers.test.ts` lines 195, 308, and 316 read `public/app.js` as text. The fix adds no banned word and keeps `textContent`, `credentials: 'omit'`, and `encodeURIComponent`. No edit | U4-site-late-replies-and-raw-errors |
| Output change | `src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts` line 79 expects a later refresh to clear an error. A new request after an error counts as normal. No edit | U4-site-late-replies-and-raw-errors |
| Output change | none found for a site test that sends raw bytes or expects 431 | U4-site-late-replies-and-raw-errors |
| Output change | none found for a BFF test that sends raw bytes or expects 431 | U5-bff-raw-errors |
| Output change | none found for a receiver test that sends raw bytes or expects 431 | U6-receiver-raw-errors |
| New test file | `src/core-api/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U1-core-api-input-and-settings |
| New test file | `src/webhook-dispatcher/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U2-dispatcher-svix-and-robustness |
| New test file | `src/partner-portal/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U3-portal-bounded-svix |
| New test file | `src/partner-site/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U4-site-late-replies-and-raw-errors |
| New test file | `src/partner-bff/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U5-bff-raw-errors |
| New test file | `src/partner-receiver/vitest.config.ts` includes `tests/unit/**/*.test.ts` | U6-receiver-raw-errors |

## Branch-point reads

Base: `origin/main` at `17b9d3f`, read after `git fetch origin`. No file a unit edits differs between `origin/main` and this branch.

| File | Commit read | Unit |
|------|-------------|------|
| src/core-api/src/app.ts | 8da33ca | U1-core-api-input-and-settings |
| src/core-api/src/server.ts | 47ad832 | U1-core-api-input-and-settings |
| src/core-api/src/settings.ts | new | U1-core-api-input-and-settings |
| src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts | new | U1-core-api-input-and-settings |
| src/webhook-dispatcher/src/svix-api.ts | 47ad832 | U2-dispatcher-svix-and-robustness |
| src/webhook-dispatcher/src/consumer.ts | 47ad832 | U2-dispatcher-svix-and-robustness |
| src/webhook-dispatcher/src/app.ts | 8da33ca | U2-dispatcher-svix-and-robustness |
| src/webhook-dispatcher/tests/unit/test-req-1402-bounded-svix-calls.test.ts | new | U2-dispatcher-svix-and-robustness |
| src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts | new | U2-dispatcher-svix-and-robustness |
| src/partner-portal/src/svix-api.ts | 17b9d3f | U3-portal-bounded-svix |
| src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts | new | U3-portal-bounded-svix |
| src/partner-site/public/app.js | e30a255 | U4-site-late-replies-and-raw-errors |
| src/partner-site/src/app.ts | 1d8cb4d | U4-site-late-replies-and-raw-errors |
| src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts | new | U4-site-late-replies-and-raw-errors |
| src/partner-site/tests/unit/test-req-1405-raw-http-errors.test.ts | new | U4-site-late-replies-and-raw-errors |
| src/partner-bff/src/app.ts | 17b9d3f | U5-bff-raw-errors |
| src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts | new | U5-bff-raw-errors |
| src/partner-receiver/src/app.ts | 17b9d3f | U6-receiver-raw-errors |
| src/partner-receiver/tests/unit/test-req-1405-raw-http-errors.test.ts | new | U6-receiver-raw-errors |
| src/core-api/component.yml | 17b9d3f | U7-living-docs |
| src/core-api/docs/interface-contract.md | 17b9d3f | U7-living-docs |
| src/core-api/docs/quirks.md | 17b9d3f | U7-living-docs |
| src/core-api/docs/risk.md | 17b9d3f | U7-living-docs |
| src/core-api/docs/test-coverage.md | 17b9d3f | U7-living-docs |
| src/webhook-dispatcher/component.yml | 8da33ca | U7-living-docs |
| src/webhook-dispatcher/docs/interface-contract.md | 8da33ca | U7-living-docs |
| src/webhook-dispatcher/docs/quirks.md | 8da33ca | U7-living-docs |
| src/webhook-dispatcher/docs/risk.md | 67185f2 | U7-living-docs |
| src/webhook-dispatcher/docs/test-coverage.md | 8da33ca | U7-living-docs |
| src/partner-portal/component.yml | 17b9d3f | U7-living-docs |
| src/partner-portal/docs/interface-contract.md | 17b9d3f | U7-living-docs |
| src/partner-portal/docs/quirks.md | 17b9d3f | U7-living-docs |
| src/partner-portal/docs/risk.md | 17b9d3f | U7-living-docs |
| src/partner-portal/docs/test-coverage.md | 17b9d3f | U7-living-docs |
| src/partner-site/component.yml | 1d8cb4d | U7-living-docs |
| src/partner-site/docs/interface-contract.md | 1d8cb4d | U7-living-docs |
| src/partner-site/docs/quirks.md | 1d8cb4d | U7-living-docs |
| src/partner-site/docs/test-coverage.md | 1d8cb4d | U7-living-docs |
| src/partner-bff/component.yml | 17b9d3f | U7-living-docs |
| src/partner-bff/docs/interface-contract.md | 17b9d3f | U7-living-docs |
| src/partner-bff/docs/quirks.md | 17b9d3f | U7-living-docs |
| src/partner-bff/docs/test-coverage.md | 17b9d3f | U7-living-docs |
| src/partner-receiver/component.yml | 17b9d3f | U7-living-docs |
| src/partner-receiver/docs/interface-contract.md | 17b9d3f | U7-living-docs |
| src/partner-receiver/docs/quirks.md | 17b9d3f | U7-living-docs |
| src/partner-receiver/docs/test-coverage.md | 17b9d3f | U7-living-docs |
| docs/architecture-overview.md | 17b9d3f | U7-living-docs |
| product.yml | 17b9d3f | U7-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-core-api-input-and-settings | none | src/core-api/src/app.ts, src/core-api/src/server.ts, src/core-api/src/settings.ts, src/core-api/tests/unit/test-req-1401-core-api-input-and-settings.test.ts | 1 | none | vitest:core-api, tsc:core-api |
| U2-dispatcher-svix-and-robustness | none | src/webhook-dispatcher/src/svix-api.ts, src/webhook-dispatcher/src/consumer.ts, src/webhook-dispatcher/src/app.ts, src/webhook-dispatcher/tests/unit/test-req-1402-bounded-svix-calls.test.ts, src/webhook-dispatcher/tests/unit/test-req-1403-dispatcher-robustness.test.ts | 1 | none | vitest:webhook-dispatcher, tsc:webhook-dispatcher |
| U3-portal-bounded-svix | none | src/partner-portal/src/svix-api.ts, src/partner-portal/tests/unit/test-req-1402-bounded-svix-calls.test.ts | 1 | none | vitest:partner-portal, tsc:partner-portal |
| U4-site-late-replies-and-raw-errors | none | src/partner-site/public/app.js, src/partner-site/src/app.ts, src/partner-site/tests/unit/test-req-1404-site-late-replies.test.ts, src/partner-site/tests/unit/test-req-1405-raw-http-errors.test.ts | 1 | none | vitest:partner-site, tsc:partner-site |
| U5-bff-raw-errors | none | src/partner-bff/src/app.ts, src/partner-bff/tests/unit/test-req-1405-raw-http-errors.test.ts | 1 | none | vitest:partner-bff, tsc:partner-bff |
| U6-receiver-raw-errors | none | src/partner-receiver/src/app.ts, src/partner-receiver/tests/unit/test-req-1405-raw-http-errors.test.ts | 1 | none | vitest:partner-receiver, tsc:partner-receiver |
| U7-living-docs | U1-core-api-input-and-settings, U2-dispatcher-svix-and-robustness, U3-portal-bounded-svix, U4-site-late-replies-and-raw-errors, U5-bff-raw-errors, U6-receiver-raw-errors | src/core-api/component.yml, src/core-api/docs/interface-contract.md, src/core-api/docs/quirks.md, src/core-api/docs/risk.md, src/core-api/docs/test-coverage.md, src/webhook-dispatcher/component.yml, src/webhook-dispatcher/docs/interface-contract.md, src/webhook-dispatcher/docs/quirks.md, src/webhook-dispatcher/docs/risk.md, src/webhook-dispatcher/docs/test-coverage.md, src/partner-portal/component.yml, src/partner-portal/docs/interface-contract.md, src/partner-portal/docs/quirks.md, src/partner-portal/docs/risk.md, src/partner-portal/docs/test-coverage.md, src/partner-site/component.yml, src/partner-site/docs/interface-contract.md, src/partner-site/docs/quirks.md, src/partner-site/docs/test-coverage.md, src/partner-bff/component.yml, src/partner-bff/docs/interface-contract.md, src/partner-bff/docs/quirks.md, src/partner-bff/docs/test-coverage.md, src/partner-receiver/component.yml, src/partner-receiver/docs/interface-contract.md, src/partner-receiver/docs/quirks.md, src/partner-receiver/docs/test-coverage.md, docs/architecture-overview.md, product.yml | 2 | The docs, test counts, and versions record what U1 to U6 built | none |

Batch 1 runs six units, one per workspace, as the human asked for parallel subagents. No two units share a file, a Vitest run, or a type check. The U2 and U3 tests and the three REQ-1405 tests listen on port 0 on loopback, so the kernel gives each its own port. U1 holds a port 0 listener and starts `src/server.ts` on it. No unit takes a fixed port, so no unit meets the clean-clone suite on ports 3000 to 3999 and 4010. No unit writes `package-lock.json`, because no dependency changes. U7 runs alone after them, since it records their test counts.

## Unit notes

- U1: the JSON parser takes `parseAs: 'buffer'`. It reads the charset from `request.headers['content-type']`, strips quotes, and lower-cases it before the check.
- U1: a refused charset or a decode failure calls `done` with an error whose `statusCode` is 400. The present error handler maps it to `VALIDATION_ERROR` (ADR-0030).
- U1: the early 404 hook comes after `createAuthHook` in `onRequest` and checks `request.is404`. It sends the present not-found envelope.
- U1: `loadServerSettings` copies `read` and `wholeNumber` from the BFF settings. `server.ts` calls it after the key check, prints the message, and exits 1.
- U1: `server.ts` wraps `app.listen` in a `try` block. A failure prints `core-api failed to start: {message}` with `console.error` and exits 1.
- U2: `createSvixApis` passes `numRetries: 0` beside `requestTimeout`. The comment names the SDK default of 2 retries as the cause of the 15 s stall.
- U2: the poll loop catch calls a new `describeThrown(value)` that returns a string of at most 200 characters, or `unknown error`.
- U2: the early 404 hook goes in the routes scope after `tracingPlugin` and checks `request.is404`. The REQ-1204 span test proves the span still ends.
- U3: `createPortalSvix` passes `numRetries: 0` beside `requestTimeout`. Every route that maps a Svix fault to 502 keeps its mapping.
- U4: `refresh()` awaits the two reads apart and checks each counter on its own reply. `showError()` increments the three counters first.
- U4: the page harness loads `public/app.js` in `node:vm` with a fake `document`, element map, and `fetch`. It adds no dependency.
- U4, U5, U6: each `clientErrorHandler` builds the body with the service's own `errorBody`. It writes the reply once and destroys the socket.
- U4, U5, U6: each REQ-1405 test sends raw bytes with `node:net` to `app.listen({ port: 0, host: '127.0.0.1' })`. It closes the app in `afterEach`.
- U7: each changed `component.yml` moves to 0.13.0 and gains its new test counts. `product.yml` derives 0.13.0 under `max-component-version`.
- U7: the dispatcher and portal `quirks.md` name `numRetries: 0` and the single try. The `core-api` interface contract names the charset rule and the `PORT` and `HOST` rules.
- U7: the site, BFF, and receiver interface contracts name the raw 400 reply. `docs/architecture-overview.md` names the 5 s Svix bound.

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | Svix SDK 2.11.2 sends one try when `numRetries` is 0 | U2 and U3 add an `AbortSignal` limit per call |
| A-002 | SQS redelivery replaces the SDK retries in the dispatcher | A brief Svix fault delays a delivery by one visibility timeout |
| A-003 | Node hands every malformed raw request to the Fastify `clientErrorHandler` | A fault class still gets the Node default, and round 5 finds it |
| A-004 | No test in the suites starts `core-api` with `PORT` 0 and reaches the listen step | A test fails at start, and U1 gives it a real port |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
