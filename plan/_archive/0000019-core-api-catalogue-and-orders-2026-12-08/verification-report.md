---
title: "Verification Report - 0000019-core-api-catalogue-and-orders"
summary: "Each acceptance criterion checked against the running core-api."
---
# Verification Report - 0000019-core-api-catalogue-and-orders

## What ran

- `core-api` through `npx tsx src/server.ts` on `127.0.0.1:3100`, with one random key made for the run. The agent stopped the process after the checks.
- A Node script in the scratchpad sent each request with `fetch` and read the status and body.
- The server log held 1099 lines. None held the key or a customer email.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| AC-1 categories lifecycle and duplicate slug | HTTP request | verified | POST 201, GET 200, PATCH 200, DELETE 204, GET after 404. A second slug returned 409 `CONFLICT` |
| AC-2 product category link | HTTP request | verified | The `categoryId` filter returned `total` 2. A missing category returned 422 `REFERENCE_NOT_FOUND` with field `categoryId` |
| AC-3 category in use | HTTP request | verified | DELETE returned 409 `CONFLICT`, and a GET after returned 200 |
| AC-4 customers | HTTP request | verified | POST 201, PATCH 200, DELETE 204. The same email in another case returned 409. DELETE with an order returned 409 `CONFLICT` |
| AC-5 order price snapshot | HTTP request | verified | The order returned 201, status `pending`, total 450 GBP. After a product price change, the line kept `unitPrice` 100 |
| AC-6 order refusals | HTTP request | verified | Mixed currencies returned 422 `CURRENCY_MISMATCH`. A missing product and a missing customer each returned 422 `REFERENCE_NOT_FOUND`. The customer's order count stayed 1 |
| AC-7 status machine | HTTP request | verified | `paid`, `shipped`, and `delivered` each returned 200. `shipped` to `cancelled` returned 409 `INVALID_STATUS_TRANSITION` |
| AC-8 order list | HTTP request | verified | `customerId` with `limit=1` returned 1 order, `total` 2, and `next` 1 |
| AC-9 auth on new routes | HTTP request | verified | 36 of 36 method and path calls with no key returned 401. `/%61pi/v1/orders` returned 401 |
| AC-9 contract parity | none | not-verifiable | HTTP can't list the registered routes. The unit test compares them with the 19 contract operations |
| AC-10 order latency | HTTP request | verified | p95 1.79 ms over 200 sequential 3-line order creates |
| NFR-003 log privacy | Log inspection | verified | The server log held no customer email and no key |

## Verify cycles

1. The first probe sent `content-type: application/json` with an empty `DELETE` body. Fastify returned 400 for each delete. Product `DELETE` on `origin/main` does the same, so the cause predates this feature. The probe now sends the header only with a body. `src/core-api/docs/quirks.md` and backlog 0000033 record the behaviour.
