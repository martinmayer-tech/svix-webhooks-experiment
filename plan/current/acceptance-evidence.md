---
title: "Acceptance Evidence - 0000018-walking-skeleton"
summary: "Checks, security, and execution evidence for the walking skeleton PR."
---
# Acceptance Evidence - 0000018-walking-skeleton

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass after 1 self-correct cycle. `ajv` used directly is on the avoid list. `src/core-api/docs/quirks.md` records the exception |
| `npm audit` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 18 passed, 0 failed |
| System API tests (`npm run test:system`) | 16 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0 |
| Baseline | No earlier suite, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 1. P2 reworks: 3 (REQ-001, REQ-003, REQ-004).

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-001 | `test-req-001-products-crud.test.ts`, 4 | `req-001-products-crud.spec.ts`, 4 | yes |
| REQ-002 | `test-req-002-list-pagination.test.ts`, 3 | `req-002-list-pagination.spec.ts`, 3 | yes |
| REQ-003 | `test-req-003-validation-errors.test.ts`, 4 | `req-003-validation-errors.spec.ts`, 2 | yes |
| REQ-004 | `test-req-004-api-key-auth.test.ts`, 4 | `req-004-api-key-auth.spec.ts`, 3 | yes |
| REQ-005 | `test-req-005-contract-parity.test.ts`, 3 | `req-005-contract-parity.spec.ts`, 2 | yes |
| REQ-006 | none | none | yes, through the P4 CI run |
| REQ-007 | none | none | yes, through file inspection |

## Security

No critical or high finding is open. P2 fixed one high finding, an auth bypass through a percent-encoded path (`src/core-api/src/auth.ts:22`). Open findings, all accepted for a local proof:

- S-001, medium: no rate limit on `/api/v1/`. Backlog 0000029.
- S-002, low: keys have no expiry or rotation (ADR-0005).
- S-003, low: the in-memory store has no size cap.
- S-004, low: plain HTTP, bound to `127.0.0.1` by default.

## Execution evidence

The agent started `core-api` on a local port with a random key and sent real requests. 17 criteria are `verified`. The server log held no copy of the key.

`not-verifiable` criteria:

- REQ-003 AC-3: the running service has no route that throws. A unit test injects a failing store.
- REQ-005 AC-2: HTTP can't list registered routes. A unit test compares the route table with the contract.
- REQ-006 AC-1: CI runs on the PR in P4.

`plan/current/verification-report.md` holds the full table.

## Search evidence

No report named a missing program.

## Docs edit pass

14 changed docs reviewed in 1 cycle. 3 docs changed. `prose-check.mjs check` exit 0.
