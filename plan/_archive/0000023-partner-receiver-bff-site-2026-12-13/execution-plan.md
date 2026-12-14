# Execution Plan - Partner receiver and BFF

> Every requirement traces to a user story or acceptance criterion.

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000023-partner-receiver-bff-site
**Version:** 0.6.0
**Status:** active

## Active Skills

| Skill | Scope | Purpose |
|-------|-------|---------|
| none | plan | No capability skill applies |

## Functional Requirements Directory

| File | Requirement |
|------|------------|
| [req-501-receiver-settings-and-health.md](requirements/req-501-receiver-settings-and-health.md) | Receiver and BFF settings with clear start errors, and `GET /health` |
| [req-502-verified-receipt.md](requirements/req-502-verified-receipt.md) | Constant-time auth header checks, the Svix signature check, and 401 with no detail |
| [req-503-repeat-and-schema-checks.md](requirements/req-503-repeat-and-schema-checks.md) | 204 for a repeat `svix-id`, 400 for a schema break, the store cap, and 413 |
| [req-504-event-read-api.md](requirements/req-504-event-read-api.md) | The read token, newest-first lists, the type filter, and cursor paging |
| [req-505-bff-views.md](requirements/req-505-bff-views.md) | Webhook views, the summary, 502 for upstream faults, and one CORS origin |
| [req-506-system-receiver-flow.md](requirements/req-506-system-receiver-flow.md) | Playwright against a real Svix server, four receivers, and the BFF |
| [req-507-mac-receiver-check.md](requirements/req-507-mac-receiver-check.md) | The Mac guide receiver section |

## Non-Functional Requirements

| ID | Category | Requirement | Target | Measurement |
|----|----------|------------|--------|-------------|
| NFR-001 | Performance | Receipt latency | p95 under 50 ms | 200 signed deliveries sent straight to the receiver (REQ-506 AC-2) |
| NFR-002 | Performance | Delivery delay | p95 under 2 s | 20 Svix messages, from the send to the stored event (REQ-506 AC-2) |
| NFR-003 | Performance | BFF list latency | p95 under 100 ms | 100 list calls with 1000 events stored (REQ-506 AC-2) |
| NFR-004 | Security | No secret, token, or body in a log line | 0 log lines hold one | A unit test reads the log stream (REQ-502 AC-3). A system test scans both logs (REQ-506 AC-3) |
| NFR-005 | Security | No read token in a BFF reply | 0 replies or headers hold it | A unit test (REQ-505 AC-3) and a system test (REQ-506 AC-3) |
| NFR-006 | Scalability | Bounded receiver store | At most `RECEIVER_MAX_EVENTS` events, default 1000 | A unit test with a cap of 3 (REQ-503 AC-3) |

## API Summary

Each service serves 5 contract operations from `plan/current/openapi-spec.yaml`. The file holds one YAML document per service. Each list reply from the receiver carries `stats` for the BFF summary (ADR-0021). The BFF sets its one CORS header in a hook, with no new dependency.

| Interface | Direction | Operation | Feature |
|-----------|-----------|-----------|---------|
| Receiver `GET /health`, `GET /openapi.yaml` | served | Liveness and the contract | REQ-501 |
| Receiver `POST /webhooks` | served, called by Svix | Check and keep one delivery | REQ-502, REQ-503 |
| Receiver `GET /v1/events`, `GET /v1/events/{id}` | served, called by the BFF | Read stored events with the read token | REQ-504 |
| BFF `GET /health`, `GET /openapi.yaml` | served | Liveness and the contract | REQ-501 |
| BFF `GET /v1/webhooks`, `GET /v1/webhooks/{id}` | served | Webhook views | REQ-505 |
| BFF `GET /v1/summary` | served | Counts per event type and `lastReceivedAt` | REQ-505 |
| Portal `POST /v1/partners`, `POST /v1/endpoints`, `GET /v1/endpoints/{endpointId}/secret` | called by the system tests | A partner, its four endpoints, and their secrets | REQ-506, REQ-507 |
| Svix `POST /api/v1/event-type/`, `POST /api/v1/app/{app_id}/msg/` | called by the system tests | Event types and test messages | REQ-506, REQ-507 |

## Data Model Summary

The receiver owns the received events in memory (ADR-0021). `src/partner-receiver/docs/data-contract.md` records them. The BFF owns no data.

| Entity | Owner Component | Key Fields | Relationships |
|--------|----------------|------------|--------------|
| Stored event | partner-receiver, in memory | `id` (the `svix-id`), `eventId`, `eventType`, `occurredAt`, `receivedAt`, `data` | One per Svix message. At most `RECEIVER_MAX_EVENTS` |
| Stats | partner-receiver, derived | `total`, `byEventType` | Counts over every stored event |
| Webhook view | partner-bff, derived per call | the stored event plus `resource`, `action`, `subjectId` | One per stored event read |

## Component Interactions

```mermaid
flowchart LR
    D[webhook-dispatcher] -->|one message per application| S[Svix server]
    P[partner-portal] -->|endpoint with auth header| S
    S -->|signed delivery with auth header| R[partner-receiver]
    AE[api-events] -.->|validateEvent| R
    B[partner-bff] -->|read token| R
    Site[A site] -->|one CORS origin| B
```

## Pass signal paths

Skipped. No requirement judges another component by its exit code.

## Test impact

The scan grepped `src/*/tests` for `partner-receiver`, `partner-bff`, `/webhooks`, `3300`, `3400`, `mac-run-guide`, `ci.yml`, `build-and-test`, and each living doc name. No path move, diff reader, or hook change applies.

| Cause | Test | Unit |
|-------|------|------|
| Public interface change | none found. No existing route, signature, or event changes. Two new services add routes | U2-receiver-core |
| Public interface change | none found. The BFF adds new routes only | U3-bff-core |
| Schema or data shape change | none found. No existing fixture or data contract changes | U2-receiver-core |
| Output change | `src/partner-portal/tests/unit/test-req-407-mac-portal-check.test.ts` reads `docs/mac-run-guide.md`. It cuts the portal section at the next level-2 heading, so the new section needs its own level-2 heading | U5-living-docs |
| New test file | none found. `src/partner-receiver/vitest.config.ts` and `src/partner-bff/vitest.config.ts` must include `tests/unit/**/*.test.ts`. The root `npm test` runs every workspace | U1-scaffold |
| New test file | none found. `src/partner-receiver/playwright.config.ts` must match `tests/system/**/*.spec.ts`. The root `npm run test:system` runs every workspace | U4-system-tests |
| Workflow job or step edit | none found for `ci.yml` or `build-and-test` in the test folders. The host-network Svix step serves the new tests. Any `ci.yml` edit keeps that step for the dispatcher and portal tests | U4-system-tests |

## Branch-point reads

| File | Commit read | Unit |
|------|-------------|------|
| src/partner-receiver/package.json | new | U1-scaffold |
| src/partner-receiver/tsconfig.json | new | U1-scaffold |
| src/partner-receiver/vitest.config.ts | new | U1-scaffold |
| src/partner-receiver/openapi.yaml | new | U1-scaffold |
| src/partner-bff/package.json | new | U1-scaffold |
| src/partner-bff/tsconfig.json | new | U1-scaffold |
| src/partner-bff/vitest.config.ts | new | U1-scaffold |
| src/partner-bff/openapi.yaml | new | U1-scaffold |
| package-lock.json | 8b6018b | U1-scaffold |
| src/partner-receiver/src/ | new | U2-receiver-core |
| src/partner-receiver/tests/unit/ | new | U2-receiver-core |
| src/partner-bff/src/ | new | U3-bff-core |
| src/partner-bff/tests/unit/ | new | U3-bff-core |
| src/partner-receiver/playwright.config.ts | new | U4-system-tests |
| src/partner-receiver/tests/system/ | new | U4-system-tests |
| .github/workflows/ci.yml | 8b6018b | U4-system-tests |
| src/partner-receiver/component.yml | new | U5-living-docs |
| src/partner-receiver/docs/ | new | U5-living-docs |
| src/partner-bff/component.yml | new | U5-living-docs |
| src/partner-bff/docs/ | new | U5-living-docs |
| src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts | new | U5-living-docs |
| src/README.md | 8b6018b | U5-living-docs |
| docs/mac-run-guide.md | 8b6018b | U5-living-docs |
| docs/manifest/mac-run-guide.md.yml | 8b6018b | U5-living-docs |
| docs/api-index.md | 8b6018b | U5-living-docs |
| docs/architecture-overview.md | 8b6018b | U5-living-docs |
| docs/component-registry.md | 8b6018b | U5-living-docs |
| docs/dependency-graph.md | 8b6018b | U5-living-docs |
| product.yml | 8b6018b | U5-living-docs |

## Concurrency plan

| Unit | Depends on | Writes | Batch | Sequential reason | Shared resources |
|------|-----------|--------|-------|-------------------|------------------|
| U1-scaffold | none | src/partner-receiver/package.json, src/partner-receiver/tsconfig.json, src/partner-receiver/vitest.config.ts, src/partner-receiver/openapi.yaml, src/partner-bff/package.json, src/partner-bff/tsconfig.json, src/partner-bff/vitest.config.ts, src/partner-bff/openapi.yaml, package-lock.json | 1 | U2 and U3 need both workspaces and both contracts | package-lock.json |
| U2-receiver-core | U1-scaffold | src/partner-receiver/src/, src/partner-receiver/tests/unit/ | 2 | none | none |
| U3-bff-core | U1-scaffold | src/partner-bff/src/, src/partner-bff/tests/unit/ | 2 | none | none |
| U4-system-tests | U2-receiver-core, U3-bff-core | src/partner-receiver/playwright.config.ts, src/partner-receiver/tests/system/, .github/workflows/ci.yml | 3 | none | port:3200, port:3300, port:3301, port:3302, port:3303, port:3400, port:8071 |
| U5-living-docs | U2-receiver-core, U3-bff-core | src/partner-receiver/component.yml, src/partner-receiver/docs/, src/partner-bff/component.yml, src/partner-bff/docs/, src/partner-receiver/tests/unit/test-req-507-mac-receiver-check.test.ts, src/README.md, docs/mac-run-guide.md, docs/manifest/mac-run-guide.md.yml, docs/api-index.md, docs/architecture-overview.md, docs/component-registry.md, docs/dependency-graph.md, product.yml | 3 | none | none |

## Assumptions

| ID | Assumption | Impact if Wrong |
|----|-----------|----------------|
| A-001 | `Webhook.verify` in SDK 2.11.2 needs the raw body bytes | The signature check fails on a parsed body. The webhook route keeps the raw bytes |
| A-002 | Svix retries a delivery after a non-2xx reply | A Svix retry can't drive the repeat test. REQ-506 AC-1 sends a direct signed repeat |
| A-003 | The host-network Svix step in `ci.yml` serves the new system tests with no new step | U4 adds a step to `ci.yml` and records the change |

## Open Questions

| ID | Question | Blocking |
|----|----------|----------|
| none | none | none |
