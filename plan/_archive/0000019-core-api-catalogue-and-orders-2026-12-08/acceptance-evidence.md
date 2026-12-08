---
title: "Acceptance Evidence - 0000019-core-api-catalogue-and-orders"
summary: "Checks, security, and execution evidence for the catalogue and orders PR."
---
# Acceptance Evidence - 0000019-core-api-catalogue-and-orders

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. No new library. `ajv` keeps its recorded exception in `src/core-api/docs/quirks.md` |
| `npm audit` | 0 vulnerabilities |
| Lint (`npm run lint`) | Exit 0 |
| Type check (`npm run typecheck`) | Exit 0 |
| Unit tests (`npm test`) | 41 passed, 0 failed |
| System API tests (`npm run test:system`) | 35 passed, 0 failed |
| Clean clone of `HEAD` | All five steps exit 0 |
| Baseline | None failed before this run, so no inherited failures |
| Archetype gates | None installed |
| Build | No build step. `tsx` runs the TypeScript, and the type check covers it |

Self-correct cycles in P3: 1, in the verification probe. P2 reworks: 0.

## Requirement coverage

| Requirement | Unit tests | System tests | Every criterion covered |
|-------------|-----------|--------------|------------------------|
| REQ-001 categories CRUD | `test-req-001-categories-crud.test.ts`, 3 | `req-101-categories-crud.spec.ts`, 2 | yes. AC-2 paging is unit-only |
| REQ-002 product category link | `test-req-002-product-category-link.test.ts`, 3 | `req-102-product-category-link.spec.ts`, 3 | yes |
| REQ-003 customers CRUD | `test-req-003-customers-crud.test.ts`, 3 | `req-103-customers-crud.spec.ts`, 3 | yes |
| REQ-004 orders create and read | `test-req-004-orders-create-and-read.test.ts`, 3 | `req-104-orders-create-and-read.spec.ts`, 3 | yes |
| REQ-005 order status machine | `test-req-005-order-status-machine.test.ts`, 3 | `req-105-order-status-machine.spec.ts`, 3 | yes |
| REQ-006 referential integrity | `test-req-006-referential-integrity.test.ts`, 3 | `req-106-referential-integrity.spec.ts`, 3 | yes |
| REQ-007 contract and auth coverage | `test-req-007-contract-and-auth-coverage.test.ts`, 3 | `req-107-contract-bodies.spec.ts`, 1, plus the auth sweep | yes |
| REQ-008 order latency | `test-req-008-order-latency.test.ts`, 1 | `nfr-003-order-latency.spec.ts`, 1 | yes |
| NFR-003 log privacy | `test-nfr-003-log-privacy.test.ts`, 1 | none | yes |

## Security

No critical or high finding is open. Open findings, all accepted for a local proof:

- S-001, medium: no rate limit on `/api/v1/`. Backlog 0000029.
- S-002, low: a 409 on a taken email shows that the email exists.
- S-003, low: the in-memory stores have no size cap.
- S-004, low: `Money.amount` has no maximum. Backlog 0000032.

## Execution evidence

The agent started `core-api` on a local port with a random key and sent real requests. 11 criteria are `verified`. The server log held no key and no customer email. Order create p95 was 1.79 ms over 200 calls.

`not-verifiable` criteria:

- AC-9 contract parity: HTTP can't list the registered routes. The unit test compares them with the contract.

## Search evidence

No report named a missing program.

## Docs edit pass

- Changed docs: `src/core-api/docs/interface-contract.md`, `quirks.md`, the migration proposal, and the changelog.
- Cycles: 1. Final `prose-check.mjs` exit code: 0.
